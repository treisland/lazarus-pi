import {audienceProjection, blankProject, migrateProject, validateProject} from './core.mjs';
import {openWebCaseStore} from './web-case-store.mjs';
import {sourceUsage} from './evidence-lifecycle.mjs';
import {recordingDuration} from './audio-model.mjs';
import {spokenGumshoeText} from './gumshoe-voice-model.mjs';
import {hashBytes, prepareWebView, webAudienceHTML} from './web-audience-export.mjs';
import {MAX_ASSET_BYTES, MAX_ASSETS, checkBundleCapacity, readWebBundle, writeWebBundle} from './web-bundle.mjs';

const types = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', pdf: 'application/pdf', txt: 'text/plain',
};
const extension = name => name.toLowerCase().split('.').pop();
const fileKind = name => {
  const ext = extension(name);
  return ['pdf', 'txt'].includes(ext) ? 'document' : types[ext]?.split('/')[0];
};
const noop = async () => {};
const unavailable = async () => { throw Error('This action is available in the desktop app.'); };
const maxNarrationBytes = 30 * 1024 * 1024;
const maxSoundtrackBytes = 25 * 1024 * 1024;
const exportTypes = {html: 'text/html', mp3: 'audio/mpeg', vtt: 'text/vtt'};

function pickFile(accept, {directory = false} = {}) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'project-files-dialog';
    dialog.setAttribute('aria-label', directory ? 'Open investigation folder' : accept === '.lpbundle' ? 'Import research bundle' : 'Import local file');
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    if (directory) input.setAttribute('webkitdirectory', '');
    input.hidden = true;
    const choose = document.createElement('button'), cancel = document.createElement('button');
    choose.type = cancel.type = 'button';
    choose.textContent = directory ? 'Choose an investigation folder…' : accept === '.lpbundle' ? 'Choose a research bundle…' : 'Choose a local file…';
    cancel.textContent = 'Cancel';
    choose.onclick = () => input.click();
    const finish = file => { dialog.remove(); resolve(file); };
    cancel.onclick = () => finish(null);
    dialog.oncancel = event => {
      if (event.target === dialog) { event.preventDefault(); finish(null); }
    };
    input.onchange = () => { if (input.files.length) finish(directory ? [...input.files] : input.files[0]); };
    dialog.append(choose, cancel, input);
    document.body.append(dialog);
    dialog.showModal();
    input.click();
  });
}

function base64(bytes) {
  let characters = '';
  for (let offset = 0; offset < bytes.length; offset += 8192)
    characters += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  return btoa(characters);
}

function fromBase64(data) {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(data);
  const characters = atob(data);
  const bytes = new Uint8Array(characters.length);
  for (let index = 0; index < bytes.length; index++) bytes[index] = characters.charCodeAt(index);
  return bytes;
}

export function createWebDesktop(capabilities = {}) {
  let storage, active, workspace, recording, audienceExport, viewPreparation, audience;
  let audienceMediaConsent = false;
  let cleanupReview;
  let caseEpoch = 0, briefingExport, soundtrackPreview;
  const audienceCommands = new Set(), audienceClosed = new Set();
  const media = new Map();
  const availableAssets = new Map();
  const voiceClips = new Map();
  const briefingClips = new Map();
  let briefingClipBytes = 0;
  const store = () => storage ??= openWebCaseStore().catch(error => { storage = null; throw error; });
  const prefs = () => JSON.parse(localStorage.getItem('lp-web-desk') || '{}');
  const setPrefs = values => localStorage.setItem('lp-web-desk', JSON.stringify({...prefs(), ...values}));
  const workspaceKey = id => 'lp-web-workspace:' + id;
  function openFromDesk(record) {
    const result = use(record);
    const hiddenRecents = {...prefs().hiddenRecents};
    delete hiddenRecents[record.id];
    setPrefs({lastId: record.id, hiddenRecents});
    return result;
  }
  function use(record) {
    if (!record) throw Error('This investigation is unavailable.');
    audienceExport?.abort();
    viewPreparation?.abort();
    capabilities.cancelWebProviderRequests?.();
    caseEpoch++;
    stopAudience();
    for (const url of media.values()) URL.revokeObjectURL(url);
    media.clear();
    availableAssets.clear();
    voiceClips.clear();
    briefingClips.clear();
    briefingClipBytes = 0;
    cleanupReview = null;
    for (const asset of record.assets) availableAssets.set(asset.path, asset);
    active = record;
    recording = null;
    audienceMediaConsent = false;
    try { workspace = JSON.parse(localStorage.getItem(workspaceKey(record.id))) ?? record.workspace; }
    catch { workspace = record.workspace; }
    return view();
  }
  function view() {
    return {project: structuredClone(active.project), path: active.id, workspace, isDraft: !!active.isDraft};
  }
  async function create(project, assets = [], links = [], isDraft = false) {
    return use(await (await store()).create({project, assets, links, isDraft}));
  }
  async function save(project, {promote = false} = {}) {
    if (!active || active.project.id !== project.id) throw Error('The active investigation has changed.');
    const record = active;
    const assets = referencedAssets(project);
    checkBundleCapacity(project, assets);
    const previousPaths = new Set(record.assets.map(asset => asset.path));
    const assetsChanged = assets.length !== previousPaths.size || assets.some(asset => !previousPaths.has(asset.path));
    const next = await (await store()).save(record.id, record.revision, {
      project, workspace, ...(assetsChanged && {assets}), ...(promote && {isDraft: false}),
    });
    active = {...record, ...next};
    return view();
  }
  function referencedAssets(project) {
    const paths = new Set(project.sources.map(source => source.asset).filter(Boolean));
    return [...paths].map(path => {
      const asset = availableAssets.get(path);
      if (!asset) throw Error('An investigation asset is missing. Restore it from a backup.');
      return asset;
    });
  }
  async function importFile(file) {
    if (!file) return null;
    if (file.name.toLowerCase() === 'project.json') return importFolder(file, async () => null);
    const started = performance.now();
    const {project, assets} = await readWebBundle(file);
    const result = await create(project, assets);
    return {...result, processingMs: performance.now() - started};
  }
  const importProject = async () => importFile(await pickFile('.lpbundle'));
  async function openFolder() {
    const files = await pickFile('', {directory: true});
    if (!files) return null;
    const registry = new Map(files.map(file => [file.webkitRelativePath.split('/').slice(1).join('/').toLowerCase(), file]));
    return importFolder(registry.get('project.json'), async path => registry.get(path.toLowerCase()));
  }
  function entryFile(entry, name) {
    return new Promise((resolve, reject) => entry.getFile(name, {}, file => file.file(resolve, reject), reject))
      .catch(error => { if (error.name !== 'NotFoundError') throw error; return null; });
  }
  async function importFolder(manifest, assetFile) {
    if (!manifest || manifest.size > 20 * 1024 * 1024) throw Error('Choose an investigation folder with a valid project.json file.');
    const project = migrateProject(JSON.parse(await manifest.text()));
    const assets = [];
    const paths = [...new Set(project.sources.map(source => source.asset).filter(Boolean))];
    if (paths.length > MAX_ASSETS) throw Error('The investigation has too many assets.');
    let size = 0;
    for (const path of paths) {
      const file = await assetFile(path);
      if (!file) throw Error('The project refers to copied files. Open its investigation folder with the assets subfolder or import a research bundle.');
      size += file.size;
      if (size > MAX_ASSET_BYTES) throw Error('The investigation folder exceeds the browser asset limit.');
      assets.push({path, bytes: new Uint8Array(await file.arrayBuffer())});
    }
    checkBundleCapacity(project, assets);
    return create(project, assets);
  }
  function openDroppedProject(file, directory) {
    if (!directory) return importFile(file);
    return entryFile(directory, 'project.json').then(manifest => importFolder(manifest, path => entryFile(directory, path)));
  }
  function cleanupCandidates(record) {
    const {project} = record;
    const byAsset = new Map();
    for (const source of project.sources) {
      if (!source.asset) continue;
      if (!byAsset.has(source.asset)) byAsset.set(source.asset, []);
      byAsset.get(source.asset).push(source);
    }
    const protectedIds = new Set([
      ...(project.materialProviders || []).filter(link => link.kind === 'source').map(link => link.materialId),
      ...(project.gumshoeJobs?.jobs || []).flatMap(job => job.resources.filter(resource => resource.kind === 'source').map(resource => resource.value)),
    ]);
    return record.assets.flatMap(asset => {
      const sources = byAsset.get(asset.path) || [];
      if (sources.some(source => source.linked || protectedIds.has(source.id) || sourceUsage(project, source.id).length)) return [];
      return [{asset: asset.path, title: sources.map(source => source.title).join(' / ') || asset.path.split('/').pop(),
        sourceIds: sources.map(source => source.id), bytes: asset.bytes.length}];
    });
  }
  async function stageFiles(project, files, kindFilter) {
    if (project.id !== active?.project.id) throw Error('The active investigation has changed.');
    const caseId = active.id;
    if (files.length > 64) throw Error('Import up to 64 files at a time.');
    const existing = referencedAssets(project);
    let total = existing.reduce((sum, asset) => sum + asset.bytes.length, 0);
    let count = existing.length;
    const results = [];
    for (const file of files) {
      try {
        const ext = extension(file.name), type = types[ext];
        const kind = type && (['pdf', 'txt'].includes(ext) ? 'document' : type.split('/')[0]);
        if (!kind || (kindFilter && kind !== kindFilter)) throw Error('Unsupported file type.');
        if (count >= MAX_ASSETS) throw Error('An investigation can contain up to 5,000 files.');
        if (file.size > 50 * 1024 * 1024 || total + file.size > MAX_ASSET_BYTES)
          throw Error('Files may be up to 50 MiB each and 100 MiB per case.');
        const id = crypto.randomUUID(), path = 'assets/' + id + '.' + ext;
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (active.id !== caseId) throw Error('The active investigation has changed.');
        availableAssets.set(path, {path, bytes});
        count++;
        total += bytes.length;
        results.push({name: file.name, source: {
          id, title: file.name.slice(0, 200), fileName: file.name.slice(0, 255), asset: path, kind,
          url: '', description: '', author: '', date: '',
        }});
      } catch (error) {
        results.push({name: file.name, error: error.message});
      }
    }
    return {projectPath: active.id, isDraft: !!active.isDraft, results};
  }
  function sourceAsset(id) {
    const source = active?.project.sources.find(item => item.id === id);
    return {source, asset: availableAssets.get(source?.asset)};
  }
  async function linkedFile(caseId, source) {
    const handle = await (await store()).linked(caseId, source.id);
    if (!handle || await handle.queryPermission({mode: 'read'}) !== 'granted') return null;
    return handle.getFile();
  }
  async function localSource(id) {
    const caseId = active?.id;
    const {source, asset} = sourceAsset(id);
    if (!source?.linked || asset) return {source, asset};
    const file = await linkedFile(caseId, source).catch(() => null);
    if (active?.id !== caseId) throw Error('The investigation changed.');
    return {source, file};
  }
  async function chooseLinkedFile(kind) {
    if (typeof window.showOpenFilePicker !== 'function') throw Error('This browser can import a copy. Use a browser with persistent file permissions to link the original.');
    let handle;
    try { [handle] = await window.showOpenFilePicker({multiple: false}); }
    catch (error) { if (error.name === 'AbortError') return null; throw error; }
    const file = await handle.getFile();
    const actualKind = fileKind(file.name);
    if (!actualKind || kind && actualKind !== kind) throw Error('Choose a supported ' + (kind || 'source') + ' file.');
    return {handle,file,kind:actualKind};
  }
  async function assetBytes(source) {
    const {asset, file} = await localSource(source.id);
    if (asset) return asset.bytes;
    if (file && file.size <= 50 * 1024 * 1024) return new Uint8Array(await file.arrayBuffer());
    return null;
  }
  const mediaRenderer = () => audienceMediaConsent ? capabilities.prepareAudienceMedia : undefined;
  function allowMedia() {
    return audienceMediaConsent ||= Boolean(capabilities.prepareAudienceMedia &&
      confirm('Send the original bytes for approved audio and video to this site’s media service? Only the approved ranges are included in audience output.'));
  }
  async function approveMedia(id, kind) {
    const {source, asset, file} = await localSource(id);
    if (!capabilities.prepareAudienceMedia || !source || source.privateNoteId || source.gumshoeJobPrivate ||
        (!asset && !file) || !['video', 'audio'].includes(source.kind) || kind && source.kind !== kind)
      throw Error('This source cannot be approved for browser audience delivery.');
    if (file?.size > 50 * 1024 * 1024) throw Error('This source exceeds the browser media service limit.');
    if (!allowMedia()) throw Error('Media approval cancelled.');
    return {hash: await hashBytes(asset?.bytes || new Uint8Array(await file.arrayBuffer()))};
  }
  async function readAsset(id) {
    const {asset, file} = await localSource(id);
    if (file) {
      const type = types[extension(file.name)];
      if (!type || !/^(audio|image|video)\//.test(type)) return null;
      if (!type.startsWith('video/')) {
        if (file.size > 50 * 1024 * 1024) throw Error('This source exceeds the browser preview limit.');
        return 'data:' + type + ';base64,' + base64(new Uint8Array(await file.arrayBuffer()));
      }
      const key = [id, file.size, file.lastModified].join(':');
      if (!media.has(key)) media.set(key, URL.createObjectURL(new Blob([file], {type})));
      return media.get(key);
    }
    if (!asset) return null;
    const type = types[extension(asset.path)];
    if (!type || type.startsWith('application/') || type.startsWith('text/')) return null;
    if (type.startsWith('image/') || type.startsWith('audio/')) return 'data:' + type + ';base64,' + base64(asset.bytes);
    if (!media.has(asset.path)) media.set(asset.path, URL.createObjectURL(new Blob([asset.bytes], {type})));
    return media.get(asset.path);
  }
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function voiceClip(token) {
    const clip = voiceClips.get(token);
    if (!clip || clip.caseId !== active?.id) throw Error('This clip is unavailable. Play the answer again.');
    return clip;
  }
  function soundtrackDescription(track) {
    if (track && track.id === soundtrackPreview?.id) return soundtrackPreview;
    if (soundtrackPreview) URL.revokeObjectURL(soundtrackPreview.url);
    soundtrackPreview = track ? {id: track.id, name: track.name, url: URL.createObjectURL(track.file)} : null;
    return soundtrackPreview;
  }
  function readBriefingClips(tokens, briefing, caseId) {
    if (!Array.isArray(tokens) || tokens.length < 1 || tokens.length > 32 || tokens.length !== briefing.cards.length)
      throw Error('Play the complete narration with one voice before downloading.');
    const clips = tokens.map((token, index) => {
      const clip = briefingClips.get(token);
      const card = briefing.cards[index];
      if (clip?.caseId !== caseId || clip.text !== spokenGumshoeText(card.narration ?? card.text))
        throw Error('Narration is no longer ready. Play the complete briefing again.');
      return clip;
    });
    if (clips.some(clip => clip.voice !== clips[0].voice))
      throw Error('Play the complete narration with one voice before downloading.');
    return clips;
  }
  function stopAudience() {
    const view = audience;
    if (!view) return;
    audience = null;
    clearTimeout(view.timer);
    view.controller?.abort();
    view.channel.postMessage({type: 'stop'});
    view.channel.close();
    audienceClosed.forEach(listener => listener());
  }
  const api = {
    web: true,
    webBriefingExport: false,
    async createCase(kind, title) {
      if (kind !== 'sample') return create(blankProject(title), [], [], true);
      const response = await fetch(new URL('./sample.lpbundle', import.meta.url));
      if (!response.ok) throw Error('The sample case could not be loaded.');
      const {project, assets} = await readWebBundle(await response.blob());
      project.id = crypto.randomUUID();
      return create(project, assets, [], true);
    },
    async caseDeskState() {
      const settings = prefs();
      const rows = await (await store()).list();
      const entries = rows.map(row => ({
        ...row, available: true, lastOpenedAt: row.updatedAt,
        pinned: !!settings.pins?.[row.id], collection: settings.collections?.[row.id] || '',
      }));
      const hidden = settings.hiddenRecents || {};
      return {
        recents: entries.filter(row => !hidden[row.id]),
        hiddenRecents: entries.filter(row => hidden[row.id]),
        drafts: rows.filter(row => row.isDraft).map(row => ({...row, path: row.id})),
        lastId: entries.some(row => row.id === settings.lastId && !hidden[row.id]) ? settings.lastId : null,
        reopenLast: !!settings.reopenLast,
      };
    },
    async openRecent(id) { return openFromDesk(await (await store()).read(id)); },
    async removeRecent(id) {
      const settings = prefs();
      setPrefs({hiddenRecents: {...settings.hiddenRecents, [id]: true}, ...(settings.lastId === id && {lastId: null})});
    },
    async recoverCaseDraft(id) {
      const record = await (await store()).read(id);
      if (!record?.isDraft) throw Error('This draft is unavailable.');
      return openFromDesk(record);
    },
    async discardDrafts(drafts) {
      if (!Array.isArray(drafts) || drafts.length > 100) throw Error('Choose up to 100 drafts.');
      const result = {discarded: [], failed: []};
      if (!drafts.length || !confirm('Permanently discard ' + drafts.length + (drafts.length === 1 ? ' draft' : ' drafts') + ' from this browser?')) return result;
      const database = await store();
      for (const {id, revision} of drafts) {
        try {
          if (id === active?.id) throw Error('Open a different investigation before discarding this draft.');
          await database.remove(id, revision, {draftOnly: true});
          result.discarded.push(id);
        } catch (error) {
          result.failed.push({id, error: error.message});
        }
      }
      for (const id of result.discarded) localStorage.removeItem(workspaceKey(id));
      return result;
    },
    async rememberCaseDesk(options) {
      if (active) {
        workspace = options.workspace;
        localStorage.setItem(workspaceKey(active.id), JSON.stringify(workspace));
        const settings = prefs();
        if (!settings.hiddenRecents?.[active.id] && settings.lastId !== active.id) setPrefs({lastId: active.id});
      }
    },
    async pinRecent(id, pinned) { setPrefs({pins: {...prefs().pins, [id]: pinned}}); },
    async moveToCollection(id, collection) { setPrefs({collections: {...prefs().collections, [id]: collection}}); },
    async caseDeskPreference(reopenLast) { setPrefs({reopenLast}); },
    async assertCaseRevision() {
      const record = active;
      if (!record) throw Error('Open an investigation first.');
      await (await store()).assertRevision(record.id, record.revision);
      if (active !== record) throw Error('The active investigation has changed.');
      return record.id;
    },
    async recover() {
      if (!active) return null;
      if (!confirm('Restore the previous saved version of this investigation?')) return null;
      return use(await (await store()).recover(active.id, active.revision));
    },
    async exportProject(project) {
      const started = performance.now();
      validateProject(project);
      const portable = structuredClone(project);
      const assets = referencedAssets(portable);
      const caseId = active.id;
      let bytes = assets.reduce((sum, asset) => sum + asset.bytes.length, 0);
      for (const source of portable.sources.filter(source => source.linked)) {
        const file = await linkedFile(caseId, source).catch(() => null);
        if (!file || active?.id !== caseId) throw Error('Relink the original source before downloading this investigation.');
        bytes += file.size;
        if (bytes > MAX_ASSET_BYTES || assets.length >= MAX_ASSETS) throw Error('Linked originals exceed the portable bundle limit.');
        source.asset = 'assets/' + crypto.randomUUID() + '.' + extension(file.name);
        delete source.linked;
        assets.push({path: source.asset, bytes: new Uint8Array(await file.arrayBuffer())});
      }
      const blob = await writeWebBundle(portable, assets);
      const name = project.title.replace(/[^a-z0-9._ -]/gi, '_').slice(0, 100).trim() || 'Investigation';
      download(blob, name + '.lpbundle');
      return {processingMs: performance.now() - started};
    },
    importProject, openCaseProject: openFolder, openFolder, openDroppedProject,
    openProjectFile: async () => importFile(await pickFile('.json')),
    async previewMediaCleanup() {
      const record = active;
      if (!record || await api.assertCaseRevision() !== record.id) throw Error('Open an investigation first.');
      const review = {token: crypto.randomUUID(), files: cleanupCandidates(record)};
      cleanupReview = {...review, record};
      return review;
    },
    async purgeMediaCleanup(token, paths) {
      const review = cleanupReview, record = active;
      if (!review || token !== review.token || record !== review.record || !Array.isArray(paths) || !paths.length ||
          new Set(paths).size !== paths.length || paths.some(path => !review.files.some(file => file.asset === path)))
        throw Error('The investigation changed. Review unused media again.');
      if (recording || audience || audienceExport || viewPreparation) throw Error('Finish recording or presenting before media cleanup.');
      if (!confirm('Permanently purge the selected copied files? This also replaces the previous recovery snapshot.')) return null;
      const removed = new Set(paths), project = structuredClone(record.project);
      project.sources = project.sources.filter(source => !removed.has(source.asset));
      project.updatedAt = new Date().toISOString();
      const assets = record.assets.filter(asset => !removed.has(asset.path));
      const next = await (await store()).save(record.id, record.revision, {project, assets, workspace, replaceRecovery: true});
      if (active !== record) throw Error('The active investigation changed. Reopen the cleaned case to continue.');
      return {...use(next), removed: [...removed], failed: []};
    },
    async saveCopy(project, title) {
      const copy = {...project, id: crypto.randomUUID(), title};
      const caseId = active.id;
      const database = await store();
      const links = (await Promise.all(project.sources.filter(source => source.linked).map(async source => ({
        sourceId: source.id, handle: await database.linked(caseId, source.id),
      })))).filter(source => source.handle);
      if (active?.id !== caseId) throw Error('The investigation changed.');
      return create(copy, referencedAssets(project), links);
    },
    importEvidence: stageFiles,
    async beginRecording({purpose} = {}) {
      if (!active || !['research', 'narration', 'note'].includes(purpose)) throw Error('Choose a recording purpose in an open investigation.');
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.AudioContext)
        throw Error('Microphone recording is unavailable in this browser.');
      if (recording?.expires > Date.now()) throw Error('Finish or cancel the active recording first.');
      recording = {token: crypto.randomUUID(), caseId: active.id, expires: Date.now() + 360000, started: false};
      return {token: recording.token};
    },
    async recordingStarted(token) {
      if (recording?.token !== token || recording.caseId !== active?.id || recording.expires <= Date.now())
        throw Error('The recording permission is unavailable.');
      recording.started = true;
    },
    async cancelRecording(token) {
      if (recording?.token === token) recording = null;
    },
    async saveRecording({token, data, project, title}) {
      const grant = recording;
      if (!grant?.started || grant.token !== token || grant.caseId !== active?.id || grant.expires <= Date.now())
        throw Error('Recording permission expired. Start a new recording.');
      const duration = recordingDuration(data);
      const name = title.trim().slice(0, 200);
      if (!name) throw Error('Enter a recording title.');
      const {results, projectPath, isDraft} = await stageFiles(project, [new File([data], 'recording.wav', {type: 'audio/wav'})], 'audio');
      if (!results[0].source) throw Error(results[0].error);
      if (recording !== grant) throw Error('The recording was cancelled.');
      recording = null;
      return {asset: results[0].source.asset, name, duration, projectPath, isDraft};
    },
    async importSource({project, kind} = {}) {
      const accept = Object.entries(types).filter(([ext, type]) =>
        !kind || kind === type.split('/')[0] || (kind === 'document' && ['txt', 'pdf'].includes(ext)))
        .map(([ext]) => '.' + ext).join(',');
      const file = await pickFile(accept);
      if (!file) return null;
      const result = await stageFiles(project, [file], kind);
      const item = result.results[0];
      if (item.error) throw Error(item.error);
      return {...item.source, name: item.source.fileName, projectPath: result.projectPath, isDraft: result.isDraft};
    },
    async linkSource({project, kind} = {}) {
      const caseId = active?.id;
      if (!caseId || active.project.id !== project.id) throw Error('Open an investigation first.');
      const selection = await chooseLinkedFile(kind);
      if (!selection) return null;
      if (active?.id !== caseId) throw Error('The investigation changed.');
      const id = crypto.randomUUID();
      await (await store()).link(caseId, id, selection.handle);
      return {id, name: selection.file.name.slice(0, 200), kind: selection.kind, linked: true, projectPath: caseId, isDraft: !!active.isDraft};
    },
    async relinkSource(id) {
      const caseId = active?.id;
      const {source} = sourceAsset(id);
      if (!source?.linked) throw Error('Choose a linked source first.');
      const selection = await chooseLinkedFile(source.kind);
      if (!selection) return null;
      if (active?.id !== caseId) throw Error('The investigation changed.');
      await (await store()).link(caseId, id, selection.handle);
      return true;
    },
    async importAttachmentImage(project, {file, imageUrl, pageUrl, title}) {
      if (file) return stageFiles(project, [file], 'image');
      if (!imageUrl || !capabilities.fetchWebAttachment) throw Error('Choose a local image file to attach.');
      const caseId = active?.id;
      if (!confirm('Send this public image address to the browser service to import it?')) throw Error('Image import cancelled.');
      const item = await capabilities.fetchWebAttachment({imageUrl, pageUrl, title});
      if (active?.id !== caseId) throw Error('The active investigation has changed.');
      const result = await stageFiles(project, [new File([item.bytes], item.name)], 'image');
      const source = result.results[0].source;
      if (source && item.imageOrigin) {
        source.title = item.imageOrigin.title || source.title;
        source.url = item.imageOrigin.url || '';
        if (item.imageOrigin.pageUrl) source.imagePageURL = item.imageOrigin.pageUrl;
      }
      return result;
    },
    save,
    saveDraft: project => save(project, {promote: true}),
    newProject: project => create(project, [], [], true),
    async fileOptions() { return {web: true}; },
    readAsset,
    async sourceInfo(id) {
      const {source, asset, file} = await localSource(id);
      return {available: !!source && ((!source.asset && !source.linked) || !!asset || !!file), bytes: asset?.bytes.length ?? file?.size};
    },
    async readDocument(id) {
      const {asset: saved, file} = await localSource(id);
      if (file?.size > 20 * 1024 * 1024) throw Error('Document exceeds the browser preview limit.');
      const asset = saved || (file && {path: file.name, bytes: new Uint8Array(await file.arrayBuffer())});
      if (!asset) throw Error('Document unavailable.');
      if (extension(asset.path) === 'txt' && asset.bytes.length <= 2 * 1024 * 1024)
        return {format: 'text', text: new TextDecoder().decode(asset.bytes)};
      if (extension(asset.path) === 'pdf' && asset.bytes.length <= 20 * 1024 * 1024 &&
        new TextDecoder().decode(asset.bytes.subarray(0, 5)) === '%PDF-')
        return {format: 'pdf', data: base64(asset.bytes)};
      throw Error('Document is invalid or exceeds the browser preview limit.');
    },
    async importTranscript(id) {
      if (sourceAsset(id).source?.kind !== 'audio') throw Error('Choose an audio source first.');
      const file = await pickFile('.txt,.srt,.vtt');
      if (!file) return null;
      if (!/\.(txt|srt|vtt)$/i.test(file.name) || file.size > 2 * 1024 * 1024)
        throw Error('Choose a TXT, SRT or VTT transcript under 2 MiB.');
      const text = await file.text();
      if (text.length > 500000) throw Error('Transcript limit: 500,000 characters.');
      return {name: file.name, text};
    },
    async imageSize(id) {
      const url = await readAsset(id);
      if (!url?.startsWith('data:image/')) return null;
      const image = new Image();
      image.src = url;
      await image.decode();
      return {width: image.naturalWidth, height: image.naturalHeight};
    },
    async openResearchURL(value) {
      const url = new URL(value);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw Error('Unsupported link.');
      if (confirm('Open ' + url.origin + ' in a new tab?')) window.open(url.href, '_blank', 'noopener,noreferrer');
    },
    async openSource(id) {
      const {source, asset, file} = await localSource(id);
      if (file) return download(file, file.name);
      if (source?.url && !asset) return api.openResearchURL(source.url);
      if (!asset) throw Error('Source file unavailable.');
      download(new Blob([asset.bytes]), source.fileName || asset.path.split('/').pop());
    },
    async copyText(value) { await navigator.clipboard.writeText(value); },
    async approveImage(id) {
      const {source, asset, file} = await localSource(id);
      if (!source || source.kind !== 'image' || source.privateNoteId || source.gumshoeJobPrivate ||
          (!asset && !file) || (asset?.bytes.length ?? file.size) > 20 * 1024 * 1024) throw Error('This image cannot be approved for an audience.');
      if (!confirm('Approve this image for audience presentation and offline sharing?')) throw Error('Image approval cancelled.');
      return {hash: await hashBytes(asset?.bytes || new Uint8Array(await file.arrayBuffer()))};
    },
    approveMedia,
    approveAudio: id => approveMedia(id, 'audio'),
    async prepareView({project,viewId}) {
      viewPreparation?.abort();
      const owner = new AbortController();
      viewPreparation = owner;
      try { return await prepareWebView(project, viewId, assetBytes, {signal: owner.signal, renderMedia: mediaRenderer()}); }
      catch (error) { if (!owner.signal.aborted) throw error; return null; }
      finally { if (viewPreparation === owner) viewPreparation = null; }
    },
    async cancelViewPreparation() { viewPreparation?.abort(); },
    async cancelAudienceExport() { audienceExport?.abort(); },
    async exportAudience(project) {
      if (audienceExport) throw Error('An audience export is already running.');
      if (capabilities.prepareAudienceMedia &&
          (project.evidence.some(item => item.audienceMedia) || project.views.some(view => view.narration?.approved)) &&
          !allowMedia()) return null;
      const owner = new AbortController();
      audienceExport = owner;
      const started = performance.now();
      try {
        const {html, views} = await webAudienceHTML(project, assetBytes, {signal: owner.signal, renderMedia: mediaRenderer()});
        const title = project.title.replace(/[^a-z0-9 _-]/gi, '_').slice(0, 100);
        download(new Blob([html], {type: 'text/html'}), title + '-audience.html');
        return {views, processingMs: performance.now() - started};
      } catch (error) {
        if (!owner.signal.aborted) throw error;
        return null;
      } finally { audienceExport = null; }
    },
    openAudienceWindow(project) {
      if (audience) return;
      if (capabilities.prepareAudienceMedia &&
          (project.evidence.some(item => item.audienceMedia) || project.views.some(view => view.narration?.approved))) allowMedia();
      const id = crypto.randomUUID();
      const channel = new BroadcastChannel('lazarus-audience:' + id);
      const view = {channel, ready: false, timer: null, latest: null};
      audience = view;
      channel.onmessage = ({data}) => {
        if (audience !== view) return;
        if (data?.type === 'ready') {
          view.ready = true;
          clearTimeout(view.timer);
          if (view.latest) channel.postMessage({type: 'view', view: view.latest});
        } else if (data?.type === 'closed') stopAudience();
        else if (data?.type === 'command' && ['next', 'previous', 'close', 'cutout'].includes(data.command))
          audienceCommands.forEach(listener => listener(data.command));
      };
      view.timer = setTimeout(stopAudience, 10000);
      window.open('./web-audience.html#' + id, '_blank', 'popup,noopener');
    },
    async present({project, viewId, step, reduced, cutout}) {
      const target = audience;
      if (!target) return false;
      target.controller?.abort();
      const controller = new AbortController();
      target.controller = controller;
      validateProject(project);
      const immediate = audienceProjection(project, viewId);
      const previous = target.latest;
      const needsSafeView = previous && (previous.viewId !== viewId || previous.narration || previous.cards.some(card => {
        const next = immediate.cards.find(item => item.id === card.id);
        return !next || card.image || card.media || card.title !== next.title || card.text !== next.text;
      }));
      if (needsSafeView) {
        target.latest = {...immediate, step, reduced, cutout};
        if (target.ready) target.channel.postMessage({type: 'view', view: target.latest});
      }
      try {
        const data = await prepareWebView(project, viewId, assetBytes, {signal: controller.signal, renderMedia: mediaRenderer()});
        if (audience !== target || controller.signal.aborted) return false;
        target.latest = {...data, step, reduced, cutout};
        if (target.ready) target.channel.postMessage({type: 'view', view: target.latest});
        return true;
      } catch (error) {
        if (!controller.signal.aborted) throw error;
        return false;
      }
    },
    async fetchLinkPreview() { return {}; },
    async fetchYouTubeTitle() { return null; },
    async gumshoeConnections() { return []; },
    setCaseDeskMode: noop, setTheme: noop, setInterfaceZoom: noop,
    async stopPresentation() { stopAudience(); },
    onAudienceClosed: listener => audienceClosed.add(listener),
    onAudienceCommand: listener => audienceCommands.add(listener),
    cancelSourceCapture: noop,
    cancelGumshoe: noop, cancelGumshoeJob: noop, cancelGumshoeVoice: noop,
    onGumshoeJobProgress: noop,
    onGumshoeProgress: noop, onSourceCaptureProgress: noop,
    ...capabilities,
    async getWatsonSoundtrack() {
      return soundtrackDescription(await (await store()).watsonSoundtrack());
    },
    async chooseWatsonSoundtrack() {
      const file = await pickFile('.mp3');
      if (!file) return null;
      if (extension(file.name) !== 'mp3' || file.size < 4 || file.size > maxSoundtrackBytes)
        throw Error('Choose an MP3 up to 25 MB.');
      const header = new Uint8Array(await file.slice(0, 10).arrayBuffer());
      if (!(header[0] === 255 && (header[1] & 224) === 224
        || header[0] === 73 && header[1] === 68 && header[2] === 51))
        throw Error('The selected file is not a readable MP3.');
      const track = {id: crypto.randomUUID(), name: file.name.slice(0, 255), file: new Blob([file], {type: 'audio/mpeg'})};
      await (await store()).setWatsonSoundtrack(track);
      return soundtrackDescription(track);
    },
    async removeWatsonSoundtrack() {
      await (await store()).setWatsonSoundtrack(null);
      return soundtrackDescription(null);
    },
    async generateGumshoeVoice(input) {
      const caseId = active?.id;
      const epoch = caseEpoch;
      if (!caseId || input.caseId !== active.project.id) throw Error('Open the clip’s investigation first.');
      const result = await capabilities.generateGumshoeVoice(input);
      if (epoch !== caseEpoch) throw Error('The investigation changed.');
      if (input.preview || input.transient && !input.briefing) return result;
      const token = crypto.randomUUID();
      const bytes = fromBase64(result.audio);
      if (input.transient && input.briefing) {
        if (!bytes.length || bytes.length > 8 * 1024 * 1024) throw Error('The narration exceeds its audio limit.');
        while (briefingClips.size >= 32 || briefingClipBytes + bytes.length > maxNarrationBytes) {
          const key = briefingClips.keys().next().value;
          briefingClipBytes -= briefingClips.get(key).size;
          briefingClips.delete(key);
        }
        briefingClips.set(token, {caseId: input.caseId, voice: input.voice, text: result.text, audio: result.audio, size: bytes.length});
        briefingClipBytes += bytes.length;
        return {...result, token};
      }
      voiceClips.set(token, {caseId, bytes, text: result.text});
      while (voiceClips.size > 32) voiceClips.delete(voiceClips.keys().next().value);
      return {...result, token};
    },
    async exportWatsonBriefing({caseId, briefing, format, voiceTokens, includeSoundtrack}) {
      if (!capabilities.webBriefingExport || !Object.hasOwn(exportTypes, format)) throw Error('Browser briefing export is unavailable.');
      if (briefingExport) throw Error('Wait for the current briefing download.');
      if (caseId !== active?.project.id) throw Error('The investigation changed.');
      const epoch = caseEpoch;
      const assertCase = () => { if (caseEpoch !== epoch) throw Error('The investigation changed.'); };
      const job = Symbol();
      briefingExport = job;
      try {
        const clips = voiceTokens ? readBriefingClips(voiceTokens, briefing, caseId) : undefined;
        if (format !== 'html' && !clips) throw Error('Play the complete narration before downloading.');
        const browserStore = includeSoundtrack && format === 'html' ? await store() : null;
        const track = browserStore && await browserStore.watsonSoundtrack();
        assertCase();
        if (browserStore && !track) throw Error('Choose a soundtrack in Watson settings before including it.');
        const inclusions = ['this briefing and its citations'];
        if (clips) inclusions.push('its generated narration');
        if (track) inclusions.push('the selected soundtrack (' + track.name + ')');
        const prompt = 'Send ' + new Intl.ListFormat('en').format(inclusions)
          + ' to this site’s export service to prepare your private download?';
        if (!window.confirm(prompt)) return null;
        const soundtrack = track ? base64(new Uint8Array(await track.file.arrayBuffer())) : undefined;
        if (track && (await browserStore.watsonSoundtrack())?.id !== track.id)
          throw Error('The selected soundtrack changed. Reopen the download and try again.');
        assertCase();
        const {data, filename, mime} = await capabilities.prepareWatsonBriefing({
          caseId, briefing, format, clips: clips?.map(({size, ...clip}) => clip), soundtrack,
        });
        assertCase();
        if (mime !== exportTypes[format] || typeof filename !== 'string' || filename.length > 120
          || !filename.endsWith('.' + format) || /[\\/:*?"<>|\u0000-\u001f]/.test(filename) || typeof data !== 'string')
          throw Error('The service returned an invalid briefing download.');
        const bytes = fromBase64(data);
        download(new Blob([bytes], {type: mime}), filename);
        return {path: filename};
      } finally {
        if (briefingExport === job) briefingExport = null;
      }
    },
    async exportGumshoeVoice(token) {
      const clip = voiceClip(token);
      download(new Blob([clip.bytes], {type: 'audio/mpeg'}), 'Watson audio.mp3');
      return true;
    },
    async saveGumshoeVoice({token, project}) {
      const clip = voiceClip(token);
      const {results, projectPath, isDraft} = await stageFiles(project, [new File([clip.bytes], 'watson.mp3', {type: 'audio/mpeg'})], 'audio');
      if (!results[0].source) throw Error(results[0].error);
      return {asset: results[0].source.asset, text: clip.text, projectPath, isDraft};
    },
  };
  return new Proxy(Object.freeze(api), {get: (target, key) => Reflect.get(target, key) ?? unavailable});
}
