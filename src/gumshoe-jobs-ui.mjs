import { labelWithIcon } from './icons.mjs';
import { youtubeId } from './media-viewer.mjs';
import { linkPreviewThumbnail, youtubeThumbnail } from './source-previews.mjs';
import { transcriptJumpURL, youtubeWatchURL } from './youtube-transcripts.mjs';
import { canonicalURL, validPublicURL } from './research-watches.mjs';
import { dueJobs, jobAnalysisRules, jobsState, newJob, nextJobRun, recordJobRun, recoverJobs } from './gumshoe-jobs-model.mjs';
import { reviewJobCapture } from './gumshoe-jobs-review.mjs';

const taskNames = { capture: 'Capture sources', changes: 'Watch for changes', evidence: 'Find new evidence', claims: 'Review open claims', web: 'Web crawl' };
const outputNames = { capture: 'Capture sources', evidence: 'Evidence and card updates', timeline: 'Timeline updates', claims: 'Claim review' };
const past = { complete: 'Finished', partial: 'Partial check', failed: 'Needs attention', interrupted: 'Interrupted' };
const resourceNames = { rss: 'RSS / Atom', url: 'Watched URL', text: 'Text or file excerpt', evidence: 'Case evidence' };
const dateLabel = value => value ? new Date(value).toLocaleString() : 'Manual';
const make = (tag, value) => { const node = document.createElement(tag); if (value) node.textContent = value; return node; };

function resultExcerpt(value) {
  return value.replace(/!?\[([^\]\n]*)\]\(https?:[^\s)]*\)/gi, '$1')
    .replace(/https?:\/\/[^\s<>]+/gi, '')
    .replace(/(?:^|\n)\s*(?:#{1,6}|>|[-*+])\s+/g, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function mountGumshoeJobs({ desktop, getProject, getBoard, isAvailable, change, edit, apply, form, viewSource }) {
  const dialog = document.querySelector('#gumshoe-jobs');
  const body = dialog.querySelector('[data-jobs-body]');
  const heading = dialog.querySelector('h2');
  const status = dialog.querySelector('[data-jobs-status]');
  let selectedId = null, active = null, generation = 0, progress = '', view = 'list';

  const button = (label, fn, primary = false) => {
    const action = make('button', label);
    action.type = 'button';
    if (primary) action.className = 'primary';
    action.onclick = () => Promise.resolve().then(fn).catch(error => { status.textContent = error.message; });
    return action;
  };
  const iconButton = (label, symbol, action) => {
    const control = button(label, action);
    labelWithIcon(control, symbol);
    return control;
  };

  const previewCache = new Map();
  const metadataQueue = [];
  let metadataActive = 0;
  let searchLayout = localStorage.getItem('watson-results-layout') === 'grid' ? 'grid' : 'list';

  function pumpMetadata() {
    while (metadataActive < 2 && metadataQueue.length) {
      const { host, load, applyPreview } = metadataQueue.shift();
      if (!host.isConnected || !dialog.open) continue;
      metadataActive++;
      load().then(data => {
        if (data && host.isConnected && dialog.open) applyPreview(data);
      }).catch(() => {}).finally(() => { metadataActive--; pumpMetadata(); });
    }
  }

  function previewMedia(url, update) {
    const host = make('div');
    host.className = 'watson-preview-media';
    const video = youtubeId(url);
    const domain = new URL(url).hostname.replace(/^www\./, '');
    const fallback = make('span', video ? 'YouTube' : domain);
    host.append(fallback);
    const showImage = src => {
      const image = make('img');
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      image.loading = 'lazy';
      image.onload = () => { fallback.hidden = true; };
      image.onerror = () => image.remove();
      image.src = src;
      host.prepend(image);
    };
    if (video) {
      showImage(youtubeThumbnail(video));
      const play = button('▶', () => desktop.openResearchURL(url));
      play.className = 'watson-preview-play';
      play.setAttribute('aria-label', 'Open video on YouTube');
      host.append(play);
    }
    const key = canonicalURL(url);
    const load = async () => {
      if (previewCache.has(key)) return previewCache.get(key);
      const task = video
        ? Promise.resolve(desktop.fetchYouTubeTitle(video)).then(title => ({ title }))
        : Promise.resolve(desktop.fetchLinkPreview(url)).then(async result => ({
          title: result.title, description: result.description, thumbnail: await linkPreviewThumbnail(result.image),
        }));
      if (previewCache.size >= 80) previewCache.delete(previewCache.keys().next().value);
      previewCache.set(key, task);
      task.catch(() => { if (previewCache.get(key) === task) previewCache.delete(key); });
      return task;
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      metadataQueue.push({ host, load, applyPreview: data => {
        if (data.thumbnail) showImage('data:image/jpeg;base64,' + data.thumbnail);
        update(data);
      } });
      pumpMetadata();
    }, { root: dialog, rootMargin: '100px' });
    observer.observe(host);
    return host;
  }

  function layoutSwitch(list) {
    const setPreference = layout => {
      searchLayout = layout;
      localStorage.setItem('watson-results-layout', layout);
    };
    const toggle = make('div');
    toggle.className = 'watson-layout-switch';
    toggle.setAttribute('role', 'group');
    toggle.setAttribute('aria-label', 'Results layout');
    const setLayout = value => {
      list.dataset.layout = value;
      for (const choice of toggle.children) choice.setAttribute('aria-pressed', String(choice.textContent.toLowerCase() === value));
    };
    for (const value of ['list', 'grid']) {
      toggle.append(iconButton(value === 'list' ? 'List' : 'Grid', value === 'list' ? 'list' : 'board', () => {
        setLayout(value);
        setPreference(value);
      }));
    }
    setLayout(searchLayout);
    return toggle;
  }

  const current = () => getProject().gumshoeJobs?.jobs || [];
  const selected = () => current().find(job => job.id === selectedId);
  const refresh = () => { if (dialog.open && view === 'list') render(); };
  desktop.onGumshoeJobProgress(message => {
    if (!active) return;
    progress = message;
    status.textContent = message;
    const entry = { at: new Date().toISOString(), message: message.slice(0, 250) };
    updateJob(active.jobId, job => {
      if (job.startedAt) job.liveLog = [...(job.liveLog || []), entry].slice(-40);
    });
    if (selectedId === active.jobId) body.querySelector('[data-live-run-log]')?.append(logLine(entry));
  });

  function updateJob(jobId, updater, undo = false) {
    (undo ? edit : change)(project => {
      const job = jobsState(project).jobs.find(item => item.id === jobId);
      if (job) updater(job);
    });
  }
  async function run(job, manual = false, reanalyze = false) {
    if (active || !isAvailable()) return;
    if (manual) selectedId = job.id;
    const project = getProject(), owner = { caseId: project.id, jobId: job.id, generation };
    active = owner;
    progress = 'Preparing job resources';
    const resources = job.resources.map(item => item.kind === 'evidence'
      ? { ...item, text: project.evidence.find(evidence => evidence.id === item.value)?.text?.slice(0, 10000), private: project.evidence.find(evidence => evidence.id === item.value)?.private } : item);
    const previous = job.captures.map(item => ({
      key: item.key, hash: item.analyzed || '', capturedHash: item.versions.at(-1).hash,
      text: (item.versions.find(version => version.hash === item.reviewed)?.text || '').slice(0, 2500),
    }));
    const selectedRecords = project.evidence.filter(item => job.resources.some(resource => resource.kind === 'evidence' && resource.value === item.id));
    const records = [...new Set([...selectedRecords, ...project.evidence.filter(item => !item.private)])];
    const targets = [...records.map(item => ({ id: item.id, type: item.type, title: item.title, aliases: (item.attributes?.aliases || '').slice(0, 500),
      text: (item.text || '').slice(0, 500), date: item.attributes?.dateStart || '' })),
      ...(job.output.includes('claims') ? (project.investigationClaims || []).filter(item => item.status === 'open').map(item => ({
        id: item.id, type: 'claim', title: item.title.slice(0, 200), aliases: '', text: item.rationale.slice(0, 500), date: '',
      })) : [])].slice(0, 100);
    const previousSearchAt = job.schedule.kind !== 'manual'
      ? job.runs.find(entry => entry.search && !entry.search.searchFailed)?.at : undefined;
    const input = { previousSearchAt, resources, previous, targets, provider: job.provider, model: job.model, goal: job.goal, task: job.task, instructions: job.instructions, output: job.output, discovery: job.discovery, retrySearchURLs: job.runs.find(entry => entry.search)?.search.retryURLs, reanalyze };
    const stillCurrent = () => active === owner && generation === owner.generation && getProject().id === owner.caseId;
    try {
      updateJob(job.id, current => {
        current.startedAt = new Date().toISOString();
        current.liveLog = [{ at: current.startedAt, message: reanalyze ? 'Manual reanalysis started' : manual ? 'Manual run started' : 'Scheduled run started' }];
      });
      refresh();
      const result = await desktop.runGumshoeJob(input);
      if (stillCurrent()) updateJob(job.id, current => recordJobRun(current, result));
    } catch {
      if (stillCurrent()) updateJob(job.id, current => recordJobRun(current, { captures: [], checked: 0,
        errors: [{ resource: 'Job run', message: 'Watson was busy or could not complete the run. Try Run now.' }] }));
    } finally {
      if (active === owner) { active = null; progress = ''; refresh(); }
    }
  }

  const label = (name, field) => { const row = make('label'); row.append(make('span', name), field); return row; };
  const field = (type, value = '') => { const node = make('input'); node.type = type; node.value = value; return node; };
  const textarea = value => { const node = make('textarea'); node.value = value || ''; node.maxLength = 4000; return node; };
  const select = (options, value) => {
    const node = make('select');
    for (const [id, title] of options) node.append(new Option(title, id));
    if (value !== undefined) node.value = value;
    return node;
  };

  async function editor(job, preset = {}) {
    view = 'edit';
    const caseId = getProject().id;
    const connections = await desktop.gumshoeConnections();
    if (!dialog.open || view !== 'edit' || caseId !== getProject().id) return;
    status.textContent = '';
    const searchFirst = preset.task === 'web';
    heading.textContent = searchFirst ? 'Search the web' : job ? 'Edit job' : 'New job';
    body.replaceChildren();
    const setup = make('form'), settings = make('section'), sourcePanel = make('section');
    setup.className = 'gumshoe-job-editor';
    setup.classList.toggle('watson-search-first', searchFirst);
    const title = field('text', job?.title || preset.title || ''); title.required = true; title.maxLength = 180;
    const task = select(Object.entries(taskNames), job?.task || preset.task || 'changes');
    const goal = textarea(job?.goal || preset.goal); goal.required = true;
    const instructions = textarea(job?.instructions);
    const advanced = make('details'); advanced.append(make('summary', 'Advanced instructions'), label('Job instructions', instructions),
      make('p', 'Instructions guide the analysis. Sources and proposals still go through capture and citation checks.'));
    const promptPreview = make('details');
    const promptText = make('pre');
    const renderPrompt = () => {
      promptText.textContent = jobAnalysisRules + '\n\nTask: ' + taskNames[task.value] + '\nGoal: ' + goal.value + '\nJob instructions: ' + instructions.value;
    };
    goal.oninput = instructions.oninput = renderPrompt;
    renderPrompt();
    promptPreview.append(make('summary', 'Preview analysis prompt'), promptText);
    advanced.append(promptPreview);
    const output = new Map();
    const outputGroup = make('fieldset'); outputGroup.append(make('legend', 'Outputs'));
    for (const [id, text] of Object.entries(outputNames)) {
      const check = field('checkbox'); check.checked = (job?.output || preset.output || ['evidence', 'timeline']).includes(id);
      output.set(id, check); outputGroup.append(label(text, check));
    }
    task.onchange = () => {
      const defaults = task.value === 'capture' ? ['capture'] : task.value === 'claims' ? ['claims'] : ['evidence', 'timeline'];
      for (const [id, check] of output) check.checked = defaults.includes(id);
      renderPrompt();
      if (task.value === 'web') discovery.open = true;
    };
    const provider = select([['', 'Choose a model'], ...Object.entries(connections).filter(([id]) => ['ollama', 'openai', 'anthropic'].includes(id))
      .map(([id, connection]) => [id, id + ' · ' + (id === job?.provider && job.model || connection.model)])], job?.provider || preset.provider || '');
    const schedule = select([['manual', 'Manual'], ['interval', 'Every…'], ['daily', 'Daily'], ['weekdays', 'Weekdays']], job?.schedule.kind || preset.schedule?.kind || 'manual');
    const time = field('time', job?.schedule.time || '08:00');
    const every = field('number', job?.schedule.every || preset.schedule?.every || 30);
    every.min = '1'; every.step = '1';
    const unit = select([['minutes', 'Minutes'], ['hours', 'Hours'], ['days', 'Days']], job?.schedule.unit || preset.schedule?.unit || 'minutes');
    const timeLabel = label('Local run time', time);
    const interval = make('div');
    interval.className = 'gumshoe-job-interval';
    interval.append(label('Every', every), label('Time unit', unit));
    const showSchedule = () => {
      const repeats = schedule.value === 'interval';
      interval.hidden = !repeats;
      every.disabled = unit.disabled = !repeats;
      time.disabled = timeLabel.hidden = !['daily', 'weekdays'].includes(schedule.value);
      time.required = !time.disabled;
      every.required = repeats;
    };
    schedule.onchange = showSchedule;
    showSchedule();
    const destination = select(getProject().boards.map(board => [board.id, board.title]), job?.destination || getBoard());
    settings.append(label('Job name', title), label('Task type', task), label('Goal', goal), advanced, outputGroup,
      label('Model', provider), label('Schedule', schedule), interval, timeLabel, label('Destination board', destination));
    settings.append(make('p', 'Jobs run while this case is open. Intervals start after each run finishes. Daily and weekday jobs use local time.'));
    const resources = structuredClone(job?.resources || preset.resources || []);
    if (resources.some(item => item.capture === 'transcript') && !connections.firecrawl?.hasKey) {
      status.textContent = 'Save a Firecrawl key under Watson settings → Research sources before running this watch.';
    }
    const resourceList = make('div');
    resourceList.className = 'watson-job-resources';
    const addResource = button('Add resource', async () => {
      if (resources.length >= 20) throw new Error('Add up to twenty resources.');
      const result = await form('Add job resource', [
        { name: 'kind', label: 'Resource type', type: 'select', options: Object.entries(resourceNames).map(([value, label]) => ({ value, label })) },
        { name: 'title', label: 'Name', max: 200 },
        { name: 'value', label: 'URL or text excerpt', type: 'textarea', max: 10000 },
        { name: 'record', label: 'Existing case evidence', type: 'select', options: [{ value: '', label: 'Choose evidence' },
          ...getProject().evidence.map(item => ({ value: item.id, label: item.title }))] },
        { name: 'capture', label: 'Page capture method', type: 'select', options: [{ value: 'direct', label: 'Fetch directly' }, { value: 'firecrawl', label: 'Firecrawl' }, { value: 'transcript', label: 'YouTube transcript (Firecrawl)' }] },
      ], 'Add resource');
      if (!result) return;
      const record = getProject().evidence.find(item => item.id === result.record);
      const value = result.kind === 'evidence' ? record?.id : result.value.trim();
      if (!value) throw new Error('Provide a URL, text excerpt, or evidence record for this resource type.');
      if (result.kind === 'url' && result.capture === 'transcript' && !youtubeWatchURL(value)) throw new Error('Enter a YouTube video link.');
      resources.push({ kind: result.kind, title: result.title.trim() || record?.title || (['rss', 'url'].includes(result.kind) ? new URL(value).hostname : 'Text excerpt'),
        value, ...(result.kind === 'url' ? { capture: result.capture } : {}) });
      renderResources();
    });
    const resourceUpdates = [];
    const resourceCount = make('span');
    resourceCount.className = 'watson-selected-count';
    resourceCount.setAttribute('role', 'status');
    function renderResources() {
      resourceCount.hidden = resources.length === 0;
      resourceCount.textContent = resources.length + (resources.length === 1 ? ' source selected for job' : ' sources selected for job');
      for (const update of resourceUpdates) update();
      resourceList.replaceChildren();
      for (const [index, resource] of resources.entries()) {
        const row = make('article');
        row.append(make('strong', resource.title), make('small', resource.capture === 'transcript' ? 'YouTube transcript · Firecrawl' : resource.capture === 'firecrawl' ? 'Firecrawl' : resourceNames[resource.kind]),
          button('Remove', () => { resources.splice(index, 1); renderResources(); }));
        resourceList.append(row);
      }
    }
    const importer = field('file');
    importer.accept = '.txt,.md,.csv,.json,.log,text/plain,text/markdown,text/csv,application/json';
    importer.onchange = async () => {
      const file = importer.files[0];
      if (!file) return;
      try {
        if (resources.length >= 20 || file.size > 40000) throw new Error('Choose a text file up to 40 KB and add up to twenty resources.');
        const value = (await file.text()).trim();
        if (!value || value.length > 10000) throw new Error('Choose a readable excerpt up to 10,000 characters.');
        resources.push({ kind: 'text', title: file.name.slice(0, 200), value });
        renderResources();
      } catch (error) { status.textContent = error.message; }
      finally { importer.value = ''; }
    };
    const discovery = make(searchFirst ? 'section' : 'details');
    discovery.className = 'watson-search';
    const query = field('text', job?.discovery?.query || preset.discovery?.query || ''); query.maxLength = 300;
    const domain = field('text', job?.discovery?.domain || preset.discovery?.domain || ''); domain.maxLength = 200; domain.placeholder = 'Any domain';
    const limit = select([1, 2, 3, 4, 5, 10, 15, 20].map(value => [String(value), String(value)]), String(job?.discovery?.limit || 10));
    const backends = [['brave', 'Brave Search'], ['firecrawl', 'Firecrawl Search'], ['model', 'OpenAI model web search']];
    const available = name => name === 'model'
      ? provider.value === 'openai' && Boolean(connections.openai?.hasKey)
      : Boolean(connections[name]?.hasKey);
    const backend = select([['', 'Set up a search provider'], ...backends], job?.discovery?.backend || (job?.discovery ? 'brave' : backends.find(([name]) => available(name))?.[0]));
    const mode = select([['web', 'Web'], ['news', 'News']], job?.discovery?.mode || 'web');
    const freshness = select([['any', 'Any time'], ['hour', 'Past hour'], ['day', 'Past 24 hours'], ['week', 'Past week']], job?.discovery?.freshness || 'any');
    const searchSettings = () => ({ backend: backend.value, query: query.value.trim(), domain: domain.value.trim().toLowerCase(), limit: Number(limit.value), mode: mode.value, freshness: freshness.value });
    function refreshSearchOptions() {
      mode.options[1].disabled = backend.value !== 'brave';
      if (mode.selectedOptions[0].disabled) mode.value = 'web';
      for (const option of freshness.options) {
        option.disabled = option.value === 'hour' ? backend.value !== 'firecrawl' : option.value !== 'any' && backend.value === 'model';
      }
      if (freshness.selectedOptions[0].disabled) freshness.value = 'any';
    }
    backend.onchange = refreshSearchOptions;
    function refreshSearchProviders() {
      for (const option of backend.options) {
        if (!option.value) { option.disabled = true; continue; }
        const label = backends.find(([name]) => name === option.value)[1];
        option.disabled = !available(option.value);
        option.textContent = option.disabled ? label + (option.value === 'model' ? ' · Select a configured OpenAI model' : ' · API key required') : label;
      }
      if (!job?.discovery && !available(backend.value)) backend.value = backends.find(([name]) => available(name))?.[0] || '';
    }
    provider.addEventListener('change', () => { refreshSearchProviders(); refreshSearchOptions(); });
    refreshSearchProviders();
    refreshSearchOptions();
    if (!searchFirst) discovery.open = Boolean(job?.discovery);
    const preview = make('section');
    preview.className = 'watson-search-results';
    const search = button('Search now', async () => {
      const config = searchSettings();
      if (!config.query) { query.focus(); preview.textContent = 'Enter a search query.'; return; }
      if (!['brave', 'firecrawl'].includes(config.backend)) { preview.textContent = 'Choose Brave Search or Firecrawl to preview results.'; return; }
      search.disabled = true;
      status.textContent = '';
      preview.textContent = 'Searching...';
      try {
        const result = await desktop.searchWatson(config);
        if (!preview.isConnected || JSON.stringify(config) !== JSON.stringify(searchSettings())) return;
        const toolbar = make('div');
        toolbar.className = 'watson-results-toolbar';
        const count = result.results.length;
        const countLabel = make('p', count ? count + (count === 1 ? ' result' : ' results') + (result.limitReached ? ' · Limit reached' : '') : 'No matching results.');
        countLabel.setAttribute('role', 'status');
        const hits = make('div');
        hits.className = 'watson-result-items';
        toolbar.append(countLabel, resourceCount, layoutSwitch(hits));
        if (!job) toolbar.append(iconButton('Monitor this search', 'clock', () => {
          settings.hidden = sourcePanel.hidden = footer.hidden = false;
          if (schedule.value === 'manual') { schedule.value = 'interval'; showSchedule(); }
          if (!title.value) title.value = config.query.slice(0, 180);
          if (!goal.value) { goal.value = config.query; renderPrompt(); }
          heading.textContent = 'Save search monitor';
          if (!domain.value.trim()) {
            status.textContent = 'Enter an approved domain for scheduled discovery.';
            domain.focus();
          } else title.focus();
        }));
        resourceUpdates.length = 0;
        preview.replaceChildren(toolbar, hits);
        for (const hit of result.results) {
          const row = make('article');
          row.className = 'watson-search-result';
          const content = make('div');
          content.className = 'watson-result-copy';
          const video = youtubeId(hit.url);
          const open = () => desktop.openResearchURL(hit.url);
          let resultTitle = hit.title;
          const titleButton = iconButton(resultTitle, 'external', open);
          titleButton.classList.add('watson-result-title');
          const snippet = make('p', resultExcerpt(hit.description));
          const actions = make('div');
          actions.className = 'watson-result-actions';
          let resource, addedResource, metadata, newlySavedId, initialSavedTitle;
          const savedSource = () => {
            const key = canonicalURL(hit.url);
            return getProject().sources.find(item => item.kind === 'url' && validPublicURL(item.url) && canonicalURL(item.url) === key);
          };
          const savedStatus = make('span');
          savedStatus.className = 'watson-action-state';
          labelWithIcon(savedStatus, 'check', 'Saved to Sources');
          const viewSaved = button('View source', () => {
            const source = savedSource();
            if (source) { dialog.close(); return viewSource(source.id); }
          });
          const saveSource = iconButton('Save to Sources', 'bookmark', () => {
            if (getProject().id !== caseId) throw new Error('The case changed.');
            if (!savedSource()) {
              const source = { id: crypto.randomUUID(), kind: 'url', url: hit.url,
                title: resultTitle.slice(0, 200), description: snippet.textContent.slice(0, 1000), author: '', date: '',
                ...(!video && metadata?.thumbnail ? { linkPreview: { url: hit.url, title: resultTitle.slice(0, 200),
                  thumbnail: metadata.thumbnail, fetchedAt: new Date().toISOString() } } : {}),
              };
              apply(project => project.sources.push(source));
              newlySavedId = source.id;
              initialSavedTitle = source.title;
            }
            syncSaved();
            viewSaved.focus();
          });
          saveSource.classList.add('watson-save-source');
          function syncSaved() {
            const saved = Boolean(savedSource());
            savedStatus.hidden = viewSaved.hidden = !saved;
            saveSource.hidden = saved;
          }
          const selected = make('div');
          selected.className = 'watson-job-selection';
          const added = make('span');
          labelWithIcon(added, 'check', 'Added to job');
          const remove = button('Remove', () => {
            if (resource) { resources.splice(resources.indexOf(resource), 1); renderResources(); }
            more.querySelector('summary').focus();
          });
          remove.setAttribute('aria-label', 'Remove ' + hit.title + ' from job');
          selected.append(added, remove);
          const more = make('details');
          more.className = 'watson-result-more';
          const summary = make('summary');
          labelWithIcon(summary, 'more', '');
          summary.setAttribute('aria-label', 'More actions for ' + hit.title);
          const menu = make('div');
          const add = iconButton('Add to this job', 'plus', () => {
            if (resources.length >= 20) throw new Error('This job already has 20 sources.');
            if (!resource) {
              addedResource = { kind: 'url', title: resultTitle, value: hit.url, capture: 'direct' };
              resources.push(addedResource);
              renderResources();
            }
            more.open = false;
            remove.focus();
          });
          menu.append(iconButton('Open original', 'external', () => { more.open = false; summary.focus(); return open(); }), add);
          more.append(summary, menu);
          more.addEventListener('toggle', () => {
            if (more.open) for (const other of hits.querySelectorAll('.watson-result-more[open]')) if (other !== more) other.open = false;
          });
          more.onkeydown = event => {
            if (event.key === 'Escape' && more.open) {
              event.preventDefault(); event.stopPropagation(); more.open = false; summary.focus();
            }
          };
          const sync = () => {
            resource = resources.find(item => item.kind === 'url' && canonicalURL(item.value) === canonicalURL(hit.url));
            add.hidden = Boolean(resource);
            selected.hidden = !resource;
          };
          resourceUpdates.push(sync);
          sync();
          syncSaved();
          actions.append(saveSource, savedStatus, viewSaved, more, selected);
          const media = previewMedia(hit.url, data => {
            metadata = data;
            if (data.title) {
              resultTitle = data.title;
              labelWithIcon(titleButton, 'external', resultTitle);
              if (resource && resource === addedResource) { resource.title = data.title; renderResources(); }
            }
            if (data.description) snippet.textContent = resultExcerpt(data.description);
            const source = newlySavedId && savedSource();
            if (getProject().id === caseId && source?.id === newlySavedId && newlySavedId
              && source.title === initialSavedTitle && (data.title || data.thumbnail)) {
              change(() => {
                source.title = resultTitle.slice(0, 200);
                if (!video && data.thumbnail) source.linkPreview = {
                  url: hit.url, title: source.title, thumbnail: data.thumbnail, fetchedAt: new Date().toISOString(),
                };
              });
            }
          });
          content.append(titleButton, make('small', [new URL(hit.url).hostname.replace(/^www\./, ''), video ? 'YouTube video' : '', hit.reportedDate].filter(Boolean).join(' · ')), snippet);
          row.append(media, content, actions);
          hits.append(row);
        }
      } catch (error) { preview.textContent = error.message; }
      finally { search.disabled = false; }
    });
    for (const control of [query, domain, limit, mode, freshness, backend, provider]) control.addEventListener('input', () => {
      resourceUpdates.length = 0;
      preview.replaceChildren();
    });
    const searchBar = make('div');
    searchBar.className = 'watson-search-bar';
    search.className = 'primary';
    searchBar.append(label('Search query', query), search);
    query.onkeydown = event => {
      if (event.key === 'Enter') { event.preventDefault(); search.click(); }
    };
    const filters = make('div');
    filters.className = 'watson-search-filters';
    filters.append(label('Search provider', backend), label('Search type', mode), label('Time window', freshness),
      label('Approved domain', domain), label('Maximum results', limit));
    if (!searchFirst) discovery.append(make('summary', 'Web search'));
    discovery.append(searchBar, filters, preview);
    sourcePanel.append(make('h3', 'Resources'), resourceList, addResource, label('Import text excerpt', importer),
      make('p', 'Selected sources and case context are sent to the job model during analysis.'));
    renderResources();
    const footer = make('footer'), save = make('button', 'Save job'); save.className = 'primary'; save.type = 'submit';
    footer.append(button('Cancel', showList), save);
    settings.hidden = sourcePanel.hidden = footer.hidden = searchFirst;
    if (searchFirst) setup.append(discovery, settings, sourcePanel, footer);
    else setup.append(settings, sourcePanel, discovery, footer);
    body.append(setup);
    if (searchFirst) query.focus();
    setup.onsubmit = event => {
      event.preventDefault();
      try {
        if (query.value.trim()) {
          if (backend.value === 'model' && provider.value !== 'openai') throw new Error('Choose a saved OpenAI model for model web search.');
          if (backend.value !== 'model' && !connections[backend.value]?.hasKey) throw new Error('Save a key for the selected search provider in Watson settings.');
        }
        const enabled = [...output].filter(([, check]) => check.checked).map(([id]) => id);
        if (task.value !== 'capture' && enabled.some(id => id !== 'capture') && !provider.value) throw new Error('Choose a saved model connection.');
        const candidate = newJob({ title: title.value, task: task.value, goal: goal.value, instructions: instructions.value,
          output: enabled, provider: provider.value, model: (provider.value === job?.provider ? job?.model : connections[provider.value]?.model) || connections[provider.value]?.model, destination: destination.value, resources,
          schedule: schedule.value === 'interval' ? { kind: 'interval', every: Number(every.value), unit: unit.value } : { kind: schedule.value, time: time.value }, discovery: query.value.trim() ? searchSettings() : null });
        if (caseId !== getProject().id) throw new Error('The case changed.');
        if (job) updateJob(job.id, saved => {
          if (saved.startedAt) throw new Error('Wait for the current run before editing this job.');
          const { id, captures, runs, findings, paused } = saved;
          if (JSON.stringify(saved.discovery) !== JSON.stringify(candidate.discovery)) {
            for (const run of runs) if (run.search) run.search.retryURLs = [];
          }
          Object.assign(saved, candidate, { id, captures, runs, findings, paused });
        }, true);
        else edit(project => jobsState(project).jobs.push(candidate));
        selectedId = job?.id || candidate.id;
        showList();
      } catch (error) { status.textContent = error.message; }
    };
  }

  function review(job) {
    view = 'review';
    heading.textContent = 'Review findings';
    body.replaceChildren(button('Back to jobs', showList));
    const captures = make('div');
    captures.className = 'watson-review-captures';
    body.append(layoutSwitch(captures), captures);
    const findings = job.findings.filter(item => item.state === 'pending');
    if (!job.captures.some(item => item.reviewed !== item.versions.at(-1).hash) && !findings.length) body.append(make('p', 'Nothing waiting for review.'));
    for (const capture of job.captures) {
      const latest = capture.versions.at(-1);
      const pending = findings.filter(item => item.captureKey === capture.key);
      if (capture.reviewed === latest.hash && !pending.length) continue;
      const panel = make('article'); panel.className = 'gumshoe-job-capture';
      const captureTitle = make('h3', capture.title);
      if (capture.url && !latest.private) panel.append(previewMedia(capture.url, data => {
        if (data.title) captureTitle.textContent = data.title;
      }));
      panel.append(captureTitle, make('p', capture.versions.length + ' observed versions · ' + dateLabel(latest.at)));
      if (capture.reportedDate) panel.append(make('p', 'Reported date: ' + capture.reportedDate));
      if (capture.firstSeenAt) panel.append(make('p', 'First seen: ' + dateLabel(capture.firstSeenAt)));
      if (capture.lastCapturedAt) panel.append(make('p', 'Last captured: ' + dateLabel(capture.lastCapturedAt)));
      if (capture.url) {
        panel.append(button('Open original', () => desktop.openResearchURL(capture.url)));
        if (!job.resources.some(item => ['url', 'rss'].includes(item.kind) && canonicalURL(item.capture === 'transcript' ? youtubeWatchURL(item.value) : item.value) === capture.key)) {
          panel.append(button('Follow this source', () => {
            updateJob(job.id, saved => {
              if (saved.startedAt) throw new Error('Wait for the current run before following this source.');
              if (saved.resources.length >= 20) throw new Error('This job already has twenty resources.');
              saved.resources.push({ id: crypto.randomUUID(), kind: 'url', title: capture.title, value: capture.url, capture: 'direct' });
            }, true);
            review(selected());
          }));
        }
      }
      const versions = make('details'); versions.append(make('summary', latest.transcript ? 'Observed transcript versions' : 'Observed versions'));
      for (const version of [...capture.versions].reverse()) {
        const section = make('section');
        section.append(make('strong', dateLabel(version.at) + (version.hash === capture.reviewed ? ' · Reviewed' : '')), make('blockquote', version.text));
        versions.append(section);
      }
      panel.append(versions);
      function decide(action, finding, targetId) {
        apply(project => {
          const activeJob = jobsState(project).jobs.find(item => item.id === job.id);
          const activeCapture = activeJob?.captures.find(item => item.key === capture.key);
          const activeFinding = finding && activeJob?.findings.find(item => item.id === finding.id && item.state === 'pending' && item.hash === finding.hash);
          if (!activeCapture || (finding && !activeFinding)) throw new Error('This proposal changed. Reopen the review.');
          reviewJobCapture(project, activeJob, activeCapture, finding?.hash || latest.hash, { action, targetId, finding: activeFinding });
        });
        review(selected());
      }
      async function chooseTarget(finding) {
        const result = await form('Attach to existing evidence', [{
          name: 'target', label: 'Evidence card', type: 'select', searchLabel: 'Find evidence',
          options: getProject().evidence.map(item => ({ value: item.id, label: item.title })),
        }], 'Attach source');
        if (result) decide('attach', finding, result.target);
      }
      for (const finding of pending) {
        const row = make('section');
        row.append(make('h4', finding.title), make('blockquote', finding.quote), make('p', finding.reason));
        const jump = latest.transcript && transcriptJumpURL(capture.url, capture.versions.find(version => version.hash === finding.hash)?.text || '', finding.quote);
        if (jump) row.append(button('Jump to quote on YouTube', () => desktop.openResearchURL(jump)));
        const target = getProject().evidence.find(item => item.id === finding.target);
        if (target) row.append(make('p', 'Existing card · ' + target.title));
        if (finding.action === 'timeline') row.append(make('p', 'Date · ' + (finding.previousDate || 'Unknown') + ' → ' + finding.date));
        if (finding.action === 'update') row.append(make('p', 'Current · ' + finding.previous), make('p', 'Proposed · ' + finding.proposedText));
        const action = { attach: 'Attach source', evidence: 'Create evidence card', timeline: 'Update timeline', claims: 'Add context to claim', update: 'Apply card update' }[finding.action];
        row.append(button(action, () => decide(finding.action, finding, finding.target), true), button('Choose another card', () => chooseTarget(finding)),
          button(target?.type === 'person' ? 'Create separate ' + (target.attributes?.entityKind === 'organization' ? 'organization' : 'person') : 'Create separate evidence', () => decide(target?.type === 'person' ? target.attributes?.entityKind === 'organization' ? 'organization' : 'person' : 'evidence', finding)), button('Dismiss', () => decide('dismiss', finding)));
        panel.append(row);
      }
      if (!pending.length) panel.append(button(latest.transcript ? 'Save transcript' : 'Save source', () => decide('capture')), button('Attach to existing evidence', () => chooseTarget()),
        button('Create evidence card', () => decide('evidence')), button('Mark reviewed', () => decide('dismiss')));
      captures.append(panel);
    }
  }

  function logLine(entry) {
    const line = make('li');
    line.append(make('time', new Date(entry.at).toLocaleTimeString()), make('span', entry.message));
    return line;
  }
  function render() {
    heading.textContent = 'Watson Jobs';
    status.textContent = progress;
    body.replaceChildren(button('New job', () => editor(), true), button('Search the web', () => editor(null, {
      task: 'web', output: ['capture'],
    })));
    const jobs = current();
    if (!selected()) selectedId = jobs[0]?.id || null;
    if (!jobs.length) body.append(make('p', 'Create a job to capture sources or monitor changes while this case is open.'));
    const list = make('div'); list.className = 'gumshoe-job-list';
    for (const job of jobs) {
      const row = make('article');
      const last = job.runs[0];
      const runButton = button(job.startedAt ? 'Running…' : 'Run now', () => run(job, true), true);
      runButton.disabled = Boolean(active);
      if (jobs.length > 1) runButton.setAttribute('aria-label', 'Run now · ' + job.title);
      row.append(button(job.title, () => { selectedId = job.id; render(); }),
        make('p', last ? past[last.status] + ' · ' + dateLabel(last.at) + ' · ' + last.summary : 'Has not run'),
        make('p', job.startedAt ? 'Running' : job.schedule.kind === 'manual' ? 'Manual schedule · Runs on demand' : job.paused ? 'Paused' : 'Next run · ' + dateLabel(job.nextRunAt)),
        runButton, button('Review findings', () => { selectedId = job.id; review(job); }));
      list.append(row);
    }
    body.append(list);
    const job = selected();
    if (!job) return;
    const detail = make('section'); detail.className = 'gumshoe-job-detail';
    detail.append(make('h3', job.title), make('p', job.goal), ...(job.schedule.kind === 'interval' ? [make('p', 'Every ' + job.schedule.every + ' ' + (job.schedule.every === 1 ? job.schedule.unit.slice(0, -1) : job.schedule.unit))] : []), button('Edit job', () => editor(job)),
      button(job.paused ? 'Resume' : 'Pause', () => {
        updateJob(job.id, saved => { saved.paused = !saved.paused; saved.nextRunAt = nextJobRun(saved.schedule); }, true);
        render();
      }));
    if (job.provider && job.task !== 'capture' && job.output.some(kind => kind !== 'capture') && job.captures.length) {
      const reanalyze = button('Run and reanalyze', () => run(job, true, true));
      reanalyze.disabled = Boolean(active);
      detail.append(reanalyze, make('p', 'Send captured text to the saved model even when the source is unchanged.'));
    }
    if (job.startedAt) {
      const live = make('ol');
      live.className = 'gumshoe-job-log';
      live.setAttribute('data-live-run-log', '');
      live.append(...(job.liveLog || []).map(logLine));
      detail.append(make('h4', 'Current run · Running'), live);
    }
    const history = make('details'); history.append(make('summary', 'Run history'));
    history.open = true;
    for (const [index, entry] of job.runs.entries()) {
      const run = make('details');
      run.open = index === 0 && !job.startedAt;
      run.append(make('summary', past[entry.status] + ' · ' + dateLabel(entry.at)), make('p', entry.summary));
      if (entry.search) {
        const { search } = entry;
        const state = search.searchFailed ? 'Search failed' : !search.matches ? 'No search matches'
          : search.unchanged && !search.newLinks && !search.updated && !search.failed ? 'All captured results previously seen' : search.matches + ' matches';
        run.append(make('p', [state, search.newLinks + ' new sources captured', search.updated + ' updated',
          search.unchanged + ' unchanged', search.captured + ' total captured', search.failed + ' capture failures',
          search.limitReached ? 'Result limit reached' : '', search.retryURLs.length ? search.retryURLs.length + ' queued to retry' : ''].filter(Boolean).join(' / ')));
      }
      if (entry.log?.length) {
        const log = make('ol'); log.className = 'gumshoe-job-log';
        log.append(...entry.log.map(logLine)); run.append(log);
      }
      for (const failure of entry.errors || []) run.append(make('p', failure.resource + ' · ' + failure.message));
      history.append(run);
    }
    detail.append(history); body.append(detail);
  }

  function showList() { view = 'list'; render(); }
  function open(preset) {
    if (!dialog.open) dialog.showModal();
    if (preset) void editor(null, preset).catch(error => { status.textContent = error.message; });
    else showList();
  }
  function watchYouTube(source) {
    const url = youtubeWatchURL(source.url);
    if (!url) return;
    const existing = current().find(job => job.resources.some(item => item.capture === 'transcript' && youtubeWatchURL(item.value) === url));
    if (existing) { selectedId = existing.id; open(); return; }
    open({ title: ('Watch transcript · ' + source.title).slice(0, 180), task: 'capture', output: ['capture'],
      goal: 'Capture the video transcript when captions become available and watch for changes.',
      schedule: { kind: 'interval', every: 1, unit: 'hours' },
      resources: [{ kind: 'url', title: source.title, value: url, capture: 'transcript' }] });
  }
  function reset() {
    generation++;
    selectedId = null;
    if (active) desktop.cancelGumshoe().catch(() => {});
    active = null;
    if (dialog.open) dialog.close();
    if (getProject().gumshoeJobs?.jobs.some(job => job.startedAt)) change(project => recoverJobs(project));
  }
  const clock = setInterval(() => {
    if (!active && isAvailable()) {
      const next = dueJobs(getProject())[0];
      if (next) void run(next);
    }
  }, 15000);
  window.addEventListener('pagehide', () => clearInterval(clock), { once: true });
  dialog.querySelector('[data-close-jobs]').onclick = () => dialog.close();
  return { open, watchYouTube, reset };
}
