import {blankProject, validateProject} from './core.mjs';
import {openWebCaseStore} from './web-case-store.mjs';
import {MAX_ASSET_BYTES, MAX_ASSETS, checkBundleCapacity, readWebBundle, writeWebBundle} from './web-bundle.mjs';

const types = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', pdf: 'application/pdf', txt: 'text/plain',
};
const extension = name => name.toLowerCase().split('.').pop();
const noop = async () => {};
const unavailable = async () => { throw Error('This action is available in the desktop app.'); };

function pickFile(accept) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'project-files-dialog';
    dialog.setAttribute('aria-label', accept === '.lpbundle' ? 'Import research bundle' : 'Import local file');
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.hidden = true;
    const choose = document.createElement('button'), cancel = document.createElement('button');
    choose.type = cancel.type = 'button';
    choose.textContent = accept === '.lpbundle' ? 'Choose a research bundle…' : 'Choose a local file…';
    cancel.textContent = 'Cancel';
    choose.onclick = () => input.click();
    const finish = file => { dialog.remove(); resolve(file); };
    cancel.onclick = () => finish(null);
    dialog.oncancel = event => {
      if (event.target === dialog) { event.preventDefault(); finish(null); }
    };
    input.onchange = () => { if (input.files.length) finish(input.files[0]); };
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

export function createWebDesktop() {
  let storage, active, workspace;
  const media = new Map();
  const availableAssets = new Map();
  const store = () => storage ??= openWebCaseStore().catch(error => { storage = null; throw error; });
  const prefs = () => JSON.parse(localStorage.getItem('lp-web-desk') || '{}');
  const setPrefs = values => localStorage.setItem('lp-web-desk', JSON.stringify({...prefs(), ...values}));
  function use(record) {
    if (!record) throw Error('This investigation is unavailable.');
    for (const url of media.values()) URL.revokeObjectURL(url);
    media.clear();
    availableAssets.clear();
    for (const asset of record.assets) availableAssets.set(asset.path, asset);
    active = record;
    workspace = record.workspace;
    return view();
  }
  function view() {
    return {project: structuredClone(active.project), path: active.id, workspace, isDraft: false};
  }
  async function create(project, assets = []) {
    return use(await (await store()).create({project, assets}));
  }
  async function save(project) {
    if (!active || active.project.id !== project.id) throw Error('The active investigation has changed.');
    const record = active;
    const assets = referencedAssets(project);
    checkBundleCapacity(project, assets);
    const previousPaths = new Set(record.assets.map(asset => asset.path));
    const assetsChanged = assets.length !== previousPaths.size || assets.some(asset => !previousPaths.has(asset.path));
    const next = await (await store()).save(record.id, record.revision, {
      project, workspace, ...(assetsChanged && {assets}),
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
    const {project, assets} = await readWebBundle(file);
    return create(project, assets);
  }
  const importProject = async () => importFile(await pickFile('.lpbundle'));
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
    return {projectPath: active.id, isDraft: false, results};
  }
  function sourceAsset(id) {
    const source = active?.project.sources.find(item => item.id === id);
    return {source, asset: availableAssets.get(source?.asset)};
  }
  async function readAsset(id) {
    const {asset} = sourceAsset(id);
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
  const api = {
    web: true,
    async createCase(kind, title) {
      if (kind !== 'sample') return create(blankProject(title));
      const response = await fetch(new URL('./sample.lpbundle', import.meta.url));
      if (!response.ok) throw Error('The sample case could not be loaded.');
      const {project, assets} = await readWebBundle(await response.blob());
      project.id = crypto.randomUUID();
      return create(project, assets);
    },
    async caseDeskState() {
      const settings = prefs();
      const rows = await (await store()).list();
      return {recents: rows.map(row => ({
        ...row, available: true, lastOpenedAt: row.updatedAt,
        pinned: !!settings.pins?.[row.id], collection: settings.collections?.[row.id] || '',
      })), drafts: [], lastId: settings.lastId, reopenLast: !!settings.reopenLast};
    },
    async openRecent(id) { return use(await (await store()).read(id)); },
    async rememberCaseDesk(options) {
      if (active) {
        workspace = options.workspace;
        if (prefs().lastId !== active.id) setPrefs({lastId: active.id});
      }
    },
    async pinRecent(id, pinned) { setPrefs({pins: {...prefs().pins, [id]: pinned}}); },
    async moveToCollection(id, collection) { setPrefs({collections: {...prefs().collections, [id]: collection}}); },
    async caseDeskPreference(reopenLast) { setPrefs({reopenLast}); },
    async recover() {
      if (!active) return null;
      if (!confirm('Restore the previous saved version of this investigation?')) return null;
      return use(await (await store()).recover(active.id, active.revision));
    },
    async exportProject(project) {
      validateProject(project);
      const blob = await writeWebBundle(project, referencedAssets(project));
      const name = project.title.replace(/[^a-z0-9._ -]/gi, '_').slice(0, 100).trim() || 'Investigation';
      download(blob, name + '.lpbundle');
      return true;
    },
    importProject, openCaseProject: importProject, openDroppedProject: importFile,
    importEvidence: stageFiles,
    async importSource({project, kind} = {}) {
      const accept = Object.entries(types).filter(([ext, type]) =>
        !kind || kind === type.split('/')[0] || (kind === 'document' && ['txt', 'pdf'].includes(ext)))
        .map(([ext]) => '.' + ext).join(',');
      const file = await pickFile(accept);
      if (!file) return null;
      const result = await stageFiles(project, [file], kind);
      const item = result.results[0];
      if (item.error) throw Error(item.error);
      return {...item.source, name: item.source.fileName, projectPath: result.projectPath, isDraft: false};
    },
    async importAttachmentImage(project, {file}) {
      if (!file) throw Error('Choose a local image file to attach in the browser.');
      return stageFiles(project, [file], 'image');
    },
    save, newProject: create,
    async fileOptions() { return {web: true}; },
    readAsset,
    async sourceInfo(id) {
      const {source, asset} = sourceAsset(id);
      return {available: !!source && ((!source.asset && !source.linked) || !!asset), bytes: asset?.bytes.length};
    },
    async readDocument(id) {
      const {asset} = sourceAsset(id);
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
      const {source, asset} = sourceAsset(id);
      if (source?.url && !asset) return api.openResearchURL(source.url);
      if (!asset) throw Error('Source file unavailable.');
      download(new Blob([asset.bytes]), source.fileName || asset.path.split('/').pop());
    },
    async copyText(value) { await navigator.clipboard.writeText(value); },
    async prepareView() { return null; },
    async fetchLinkPreview() { return {}; },
    async fetchYouTubeTitle() { return null; },
    async gumshoeConnections() { return []; },
    setCaseDeskMode: noop, setTheme: noop, setInterfaceZoom: noop,
    cancelViewPreparation: noop, stopPresentation: noop, cancelSourceCapture: noop,
    cancelGumshoe: noop, cancelGumshoeJob: noop, cancelGumshoeVoice: noop,
    onAudienceClosed: noop, onAudienceCommand: noop, onGumshoeJobProgress: noop,
    onGumshoeProgress: noop, onSourceCaptureProgress: noop,
  };
  return new Proxy(Object.freeze(api), {get: (target, key) => Reflect.get(target, key) ?? unavailable});
}
