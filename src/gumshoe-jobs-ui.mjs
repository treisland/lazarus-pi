import {playDeskEvent} from './desk-audio.mjs';
import {openSavedResearch} from './saved-research-ui.mjs';
import {leadJobInput,leadScope} from './saved-research.mjs';
import { labelWithIcon } from './icons.mjs';
import { youtubeId } from './media-viewer.mjs';
import { linkPreviewThumbnail, youtubeThumbnail } from './source-previews.mjs';
import { transcriptJumpURL, youtubeWatchURL } from './youtube-transcripts.mjs';
import { canonicalURL, validPublicURL } from './research-watches.mjs';
import { isCaptureHeadline } from './research-capture-text.mjs';
import { dueJobs, isDiscoveryDomain, jobAnalysisRules, jobsState, newJob, nextJobRun, recordJobRun, recoverJobs, rememberResearchSearch, reviewedJobVersion } from './gumshoe-jobs-model.mjs';
import { reviewJobCapture } from './gumshoe-jobs-review.mjs';
import { jobSourceRules, qualifySavedSource, usesJobSourceRules, usesSavedSourceTrust } from './gumshoe-job-trust.mjs';
import { createFilterPopover, filterResultText, renderFilterChips } from './workspace-filters.mjs';

const taskNames = { capture: 'Capture sources', changes: 'Watch for changes', evidence: 'Find new evidence', claims: 'Review open claims', web: 'Search a website' };
const taskHelp = {
  capture: 'Save pages, feeds, or transcripts. No analysis model is needed.',
  changes: 'Compare updated source text with the reviewed version and propose meaningful changes.',
  evidence: 'Find material relevant to your goal and propose evidence or timeline updates.',
  claims: 'Find passages that support, challenge, or qualify open claims.',
  web: 'Discover matching public pages. Add a domain to narrow the search. Analysis is optional.',
};
const pendingCaptureCount = job => {
  const pending = new Set(job.findings.filter(item => item.state === 'pending').map(item => item.captureKey));
  return job.captures.filter(item => reviewedJobVersion(item) !== item.versions.at(-1) || pending.has(item.key)).length;
};
const matchesVersion = (version, reference) => version.hash === reference?.hash
  && (reference.captureAt === undefined || version.at === reference.captureAt);
const versionChoice = (capture, version) => capture.versions.filter(item => item.hash === version.hash).length > 1
  ? JSON.stringify([version.hash, version.at]) : version.hash;
const needsAttention = job => ['failed', 'partial', 'interrupted'].includes(job.runs[0]?.status);
const outputNames = { capture: 'Capture sources', evidence: 'Evidence and card updates', timeline: 'Timeline updates', claims: 'Claim review' };
const past = { complete: 'Finished', partial: 'Partial check', failed: 'Needs attention', interrupted: 'Interrupted' };
const resourceNames = { source: 'Saved case source', rss: 'RSS / Atom', url: 'Watched URL', text: 'Text or file excerpt', evidence: 'Case evidence' };
const dateLabel = value => value ? new Date(value).toLocaleString() : 'Manual';
const make = (tag, value) => { const node = document.createElement(tag); if (value) node.textContent = value; return node; };

function resultExcerpt(value) {
  return value.replace(/!?\[([^\]\n]*)\]\(https?:[^\s)]*\)/gi, '$1')
    .replace(/https?:\/\/[^\s<>]+/gi, '')
    .replace(/(?:^|\n)\s*(?:#{1,6}|>|[-*+])\s+/g, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function captureContentKind(capture, version) {
  if (version.transcript) return 'transcript';
  if (version.contentKind) return version.contentKind;
  const text = resultExcerpt(version.text);
  if (!text || isCaptureHeadline(text, capture.title)) return 'headline';
  return text.length > 600 ? 'article' : 'excerpt';
}

export function mountGumshoeJobs({ desktop, getProject, getCaseKey, getBoard, isAvailable, change, edit, apply, form, viewSource, showWorkspace, leaveWorkspace, isVisible, openResearchSettings, openWatsonSettings, isWatsonEnabled, askCapture, fetchReviewContext, syncProject }) {
  const dialog = document.querySelector('#gumshoe-jobs');
  const body = dialog.querySelector('[data-jobs-body]');
  const tabs = dialog.querySelector('.research-workspace-tabs');
  const heading = dialog.querySelector('h2');
  const status = dialog.querySelector('[data-jobs-status]');
  let selectedId = null, active = null, generation = 0, progress = '', view = 'list', searchForm, refreshSearchConnections, refreshEditorConnections, activeEditor = 0;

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
  const refreshReview = button('Refresh review', () => {
    showReview();
    (body.querySelector('.research-capture-list [aria-current="true"]') || tabs.querySelector('[aria-current]'))?.focus();
  });
  refreshReview.hidden = true;
  status.after(refreshReview);

  let jobFilter = 'all', jobQuery = '', jobTask = '', jobSchedule = '';
  const selectedJobs = new Set();
  const previewCache = new Map();
  const metadataQueue = [];
  let metadataActive = 0;
  let searchLayout = localStorage.getItem('watson-results-layout') === 'grid' ? 'grid' : 'list';

  function pumpMetadata() {
    while (metadataActive < 2 && metadataQueue.length) {
      const { host, load, applyPreview } = metadataQueue.shift();
      if (!host.isConnected && !searchForm?.contains(host)) continue;
      metadataActive++;
      load().then(data => {
        if (data && (host.isConnected || searchForm?.contains(host)) && isAvailable()) applyPreview(data);
      }).catch(() => {}).finally(() => { metadataActive--; pumpMetadata(); });
    }
  }

  function previewMedia(url, update = () => {}, { controls = true, root = dialog } = {}) {
    const host = make(controls ? 'div' : 'span');
    host.className = 'watson-preview-media';
    const video = youtubeId(url);
    const domain = new URL(url).hostname.replace(/^www\./, '');
    const fallback = make('span', video ? 'YouTube' : domain);
    host.append(fallback);
    const showImage = (src, loaded, failed) => {
      const image = make('img');
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      image.loading = 'lazy';
      image.onload = () => { fallback.hidden = true; loaded?.(); };
      image.onerror = () => { image.remove(); failed?.(); };
      image.src = src;
      host.prepend(image);
    };
    if (video) {
      if (!desktop.web) showImage(youtubeThumbnail(video));
      if (controls) {
        const play = button('▶', () => desktop.openResearchURL(url));
        play.className = 'watson-preview-play';
        play.setAttribute('aria-label', 'Open video on YouTube');
        host.append(play);
        if (desktop.web) {
          const thumbnail = button('Load thumbnail', () => {
            thumbnail.disabled = true;
            showImage(youtubeThumbnail(video), () => thumbnail.remove(), () => { thumbnail.disabled = false; });
            void desktop.fetchYouTubeTitle(video).then(title => { if (title) update({title}); }).catch(() => {});
          });
          thumbnail.className = 'watson-preview-thumbnail';
          thumbnail.title = 'Load the thumbnail from YouTube';
          host.append(thumbnail);
        }
      }
      if (desktop.web) return host;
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
    }, { root, rootMargin: '100px' });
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
  const refresh = () => {
    syncTabs();
    if (isVisible() && view === 'list') render();
  };
  const needsWatson = job => !usesSavedSourceTrust(job.sourceRules) && job.discovery?.backend === 'model' ||
    (job.task !== 'capture' && job.output.some(kind => kind !== 'capture'));
  const canRun = job => !needsWatson(job) || isWatsonEnabled();
  const browserSchedules = new Map();
  const canScheduleInBrowser = () => desktop.webParity && Boolean(navigator.locks);

  function scheduleScope(project, job) {
    const {title, schedule, resources, sourceRules, discovery, provider, model, goal, task, instructions, output} = job;
    const ids = new Set(resources.map(item => item.value));
    const records = project.evidence.filter(item => ids.has(item.id) || (needsWatson(job) && !item.private));
    const sources = project.sources.filter(item => ids.has(item.id));
    const verification = sources.length && project.recordFields?.find(field => field.semantic === 'source-verification');
    const claims = needsWatson(job) && output.includes('claims') ? project.investigationClaims : undefined;
    return JSON.stringify([project.id, title, schedule, resources, sourceRules, discovery, provider, model, goal,
      task, instructions, output, records, sources, verification, claims, desktop.webJobConnectionStamp?.()]);
  }

  function revokeBrowserSchedule(id) {
    browserSchedules.delete(id);
    if (active?.jobId === id && !active.manual) {
      active.cancelled = true;
      void desktop.cancelGumshoeJob().catch(() => {});
    }
  }

  function toggleBrowserSchedule(job) {
    if (browserSchedules.has(job.id)) { revokeBrowserSchedule(job.id); render(); return; }
    const destinations = new Set([location.origin]);
    if (needsWatson(job)) destinations.add(job.provider || 'Watson model');
    if (job.discovery) destinations.add(job.discovery.backend === 'model' ? 'OpenAI discovery' : job.discovery.backend);
    for (const resource of job.resources) {
      if (resource.capture === 'firecrawl' || resource.capture === 'transcript') destinations.add('Firecrawl');
      if (['url', 'rss'].includes(resource.kind)) destinations.add(resource.value);
    }
    const when = job.schedule.kind === 'interval' ? `Every ${job.schedule.every} ${job.schedule.unit}`
      : `${job.schedule.kind} at ${job.schedule.time}`;
    const query = job.discovery?.query || '';
    const disclosure = [`Allow “${job.title}” to run while this case is open?`, when,
      `Destinations: ${[...destinations].join(', ')}`, job.lead ? leadScope(job.lead) : query && `Search: ${query}`,
      job.lead ? 'The approved request is sent to the browser service.' : 'Job resources and captures are sent to the browser service. Feeds, discovery and redirects can lead to additional public pages.',
      needsWatson(job) && 'Analysis can send captures, selected evidence (including private evidence where selected), public case excerpts and open claims to the configured model.',
      'Closing the case or changing the approved settings ends permission.'].filter(Boolean).join('\n\n');
    if (window.confirm(disclosure)) {
      browserSchedules.set(job.id, scheduleScope(getProject(), job));
      render();
    }
  }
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
    if (!desktop.webParity || !navigator.locks) return executeJob(job, manual, reanalyze);
    const caseKey = getCaseKey();
    const revision = generation;
    await navigator.locks.request('lazarus-pi-research:' + caseKey, {ifAvailable: true}, async lock => {
      if (revision !== generation || caseKey !== getCaseKey() || !isAvailable() || active) return;
      if (!lock) {
        if (manual) status.textContent = 'A Research job is running in another tab.';
        return;
      }
      try {
        await syncProject();
        if (revision !== generation || !isAvailable()) return;
        const currentJob = current().find(item => item.id === job.id);
        if (!currentJob || (!manual && !approvedBrowserJob(currentJob))) return;
        if (current().some(item => item.startedAt)) {
          change(project => recoverJobs(project));
          await syncProject();
          if (!manual) { refresh(); return; }
        }
        if (revision !== generation || !isAvailable()) return;
        await executeJob(currentJob, manual, reanalyze);
        if (revision === generation && isAvailable()) await syncProject();
      } catch (error) {
        browserSchedules.clear();
        refresh();
        status.textContent = error.message;
      }
    });
  }

  function approvedBrowserJob(job) {
    return browserSchedules.get(job.id) === scheduleScope(getProject(), job);
  }

  async function executeJob(job, manual, reanalyze) {
    if (active || job.archived || !isAvailable()) return;
    if (!canRun(job)) { status.textContent = 'Enable Watson in Settings to run this analysis job.'; return; }
    if (manual) selectedId = job.id;
    const project = getProject(), owner = { caseId: project.id, jobId: job.id, generation, manual, usesModel: needsWatson(job) };
    const preparedScope = desktop.webParity && scheduleScope(project, job);
    const readyToSend = () => {
      const latest = current().find(item => item.id === job.id);
      return !desktop.webParity || (latest && !latest.archived && (manual || (!latest.paused && approvedBrowserJob(latest))) &&
        preparedScope === scheduleScope(project, latest));
    };
    active = owner;
    progress = 'Preparing job resources';
    const restricted = usesJobSourceRules(job.sourceRules) || job.resources.some(item => item.kind === 'source');
    const skipEvidence = usesSavedSourceTrust(job.sourceRules);
    const resources = job.resources.map(item => item.kind === 'evidence'
      ? { ...item, text: project.evidence.find(evidence => evidence.id === item.value)?.text?.slice(0, 10000), private: project.evidence.find(evidence => evidence.id === item.value)?.private } : item);
    const captureOnly = Boolean(job.lead) || desktop.webParity && !needsWatson(job);
    const previous = job.captures.map(item => {
      const baseline = reviewedJobVersion(item);
      return { key: item.key, hash: item.analyzed || '', capturedHash: item.versions.at(-1).hash,
        text: skipEvidence || captureOnly ? '' : (baseline?.text || '').slice(0, 2500), private: Boolean(baseline?.private) };
    });
    const evidenceIds = new Set(job.resources.filter(item => item.kind === 'evidence').map(item => item.value));
    const selectedRecords = skipEvidence ? [] : project.evidence.filter(item => evidenceIds.has(item.id));
    const records = [...new Set([...selectedRecords, ...project.evidence.filter(item => !item.private && (!skipEvidence || !evidenceIds.has(item.id)))])];
    const targets = [...records.map(item => ({ id: item.id, type: item.type, title: item.title, aliases: (item.attributes?.aliases || '').slice(0, 500),
      text: (item.text || '').slice(0, 500), date: item.attributes?.dateStart || '', private: Boolean(item.private) })),
      ...(job.output.includes('claims') ? (project.investigationClaims || []).filter(item => item.status === 'open').map(item => ({
        id: item.id, type: 'claim', title: item.title.slice(0, 200), aliases: '', text: item.rationale.slice(0, 500), date: '',
      })) : [])].slice(0, 100);
    const previousSearchAt = job.schedule.kind !== 'manual'
      ? job.runs.find(entry => entry.search && !entry.search.searchFailed)?.at : undefined;
    const input = { previousSearchAt: job.lead ? undefined : previousSearchAt, resources, previous: job.lead ? [] : previous, targets: captureOnly ? [] : targets, provider: job.provider, model: job.model, goal: job.goal, task: job.task, instructions: job.instructions, output: job.output, discovery: job.discovery, retrySearchURLs: job.lead ? undefined : job.runs.find(entry => entry.search)?.search.retryURLs, reanalyze,
      ...(restricted ? { caseId: project.id, jobId: job.id, sourceRules: job.sourceRules } : {}) };
    const stillCurrent = () => active === owner && generation === owner.generation && getProject().id === owner.caseId;
    let started = false, preparationError = '';
    try {
      if (restricted) await syncProject();
      if (!stillCurrent() || !isAvailable() || owner.cancelled || !readyToSend()) return;
      updateJob(job.id, current => {
        current.startedAt = new Date().toISOString();
        current.liveLog = [{ at: current.startedAt, message: reanalyze ? 'Manual reanalysis started' : manual ? 'Manual run started' : 'Scheduled run started' }];
      });
      started = true;
      if (desktop.webParity && navigator.locks) await syncProject();
      if (!stillCurrent() || owner.cancelled) return;
      refresh();
      if (!readyToSend()) {
        revokeBrowserSchedule(job.id);
        owner.cancelled = true;
        return;
      }
      playDeskEvent('watson.investigation.started');
      const result = await desktop.runGumshoeJob(input);
      if (stillCurrent() && !owner.cancelled) {
        updateJob(job.id, current => recordJobRun(current, result));
        if (current().find(item => item.id === job.id)?.runs[0]?.status === 'complete') playDeskEvent('watson.investigation.completed');
      }
    } catch (error) {
      if (stillCurrent() && !owner.cancelled && !started) preparationError = error.message;
      if (stillCurrent() && !owner.cancelled && started) {
        updateJob(job.id, current => recordJobRun(current, { captures: [], checked: 0,
          errors: [{ resource: 'Job run', message: 'The job was busy or could not complete the run. Try Run now.' }] }));
      }
    } finally {
      if (active === owner) {
        if (stillCurrent() && owner.cancelled) change(project => recoverJobs(project, Date.now(), owner.stopReason));
        active = null;
        progress = '';
        refresh();
        if (preparationError) status.textContent = preparationError;
        if (isVisible() && view === 'review') {
          status.textContent = 'A job finished.';
          refreshReview.hidden = false;
        }
      }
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
    const searchFirst = preset.task === 'web' && !job;
    view = searchFirst ? 'search' : 'edit';
    syncTabs();
    const request = ++activeEditor;
    const caseId = getProject().id;
    let connections = await desktop.gumshoeConnections();
    if (!isVisible() || request !== activeEditor || view !== (searchFirst ? 'search' : 'edit') || caseId !== getProject().id) return;
    status.textContent = '';

    heading.textContent = searchFirst ? 'Search the web' : job ? 'Edit job' : 'New job';
    body.replaceChildren();
    const setup = make('form'), settings = make('section'), sourcePanel = make('section');
    setup.className = 'gumshoe-job-editor';
    setup.classList.toggle('watson-search-first', searchFirst);
    const title = field('text', job?.title || preset.title || ''); title.required = true; title.maxLength = 180;
    const task = select(Object.entries(taskNames), job?.task || preset.task || 'capture');
    const taskGuidance = make('p', taskHelp[task.value]);
    taskGuidance.className = 'watson-task-guidance';
    taskGuidance.id = 'watson-task-guidance';
    task.setAttribute('aria-describedby', taskGuidance.id);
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
      const check = field('checkbox'); check.checked = (job?.output || preset.output || ['capture']).includes(id);
      check.disabled = id !== 'capture' && !isWatsonEnabled();
      output.set(id, check); outputGroup.append(label(text, check));
    }
    task.onchange = () => {
      taskGuidance.textContent = taskHelp[task.value];
      const defaults = !isWatsonEnabled() || ['capture', 'web'].includes(task.value) ? ['capture'] : task.value === 'claims' ? ['claims'] : ['evidence', 'timeline'];
      for (const [id, check] of output) check.checked = defaults.includes(id);
      renderPrompt();
      if (task.value === 'web') discovery.open = true;
    };
    const modelOptions = () => [['', 'Choose a model'], ...Object.entries(connections)
      .filter(([id, connection]) => ['ollama', 'openai', 'anthropic'].includes(id) && (id === 'ollama' || connection.hasKey))
      .map(([id, connection]) => [id, id + ' · ' + (id === job?.provider && job.model || connection.model)])];
    const provider = select(modelOptions(), job?.provider || preset.provider || '');
    if (provider.selectedIndex < 0) provider.value = '';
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
    const analysisSettings = make('details');
    analysisSettings.className = 'watson-job-analysis';
    analysisSettings.open = job?.output.some(kind => kind !== 'capture') || job?.discovery?.backend === 'model' || (!job && !searchFirst);
    analysisSettings.append(make('summary', 'Analyze with Watson'), outputGroup, label('Model', provider),
      label('Destination board', destination), advanced);
    const connectModel = button('Connect a Watson model…', openWatsonSettings);
    const analysisUnavailable = make('p', 'Enable Watson in Settings to configure model analysis.');
    function refreshAnalysisAvailability() {
      const enabled = isWatsonEnabled();
      analysisUnavailable.hidden = enabled;
      provider.disabled = !enabled;
      connectModel.hidden = !enabled || provider.options.length > 1;
      for (const [id, option] of output) option.disabled = id !== 'capture' && !enabled;
    }
    refreshAnalysisAvailability();
    analysisSettings.append(connectModel, analysisUnavailable);
    settings.append(make('h3', 'Job settings'), label('Job name', title), label('Task type', task), taskGuidance,
      label('Goal', goal), label('Schedule', schedule), interval, timeLabel, analysisSettings);
    const rules = jobSourceRules(job?.sourceRules || preset.sourceRules);
    const trust = make('details');
    trust.className = 'watson-job-trust';
    trust.open = usesJobSourceRules(rules);
    const verifiedOnly = field('checkbox');
    verifiedOnly.checked = rules.verifiedOnly;
    const minRating = select([['0', 'Any rating'], ...[1, 2, 3, 4, 5].map(value => [String(value), String(value)])], String(rules.minRating));
    const approvedDomains = textarea(rules.approvedDomains.join('\n'));
    approvedDomains.rows = 3;
    approvedDomains.maxLength = 2000;
    approvedDomains.placeholder = 'example.org';
    trust.append(make('summary', 'Source trust rules'), label('Verified sources only', verifiedOnly),
      label('Minimum source rating', minRating), label('Approved publisher domains', approvedDomains),
      make('p', 'Verification and rating require linked saved sources. They skip web discovery for the run and keep the configured query. When discovery runs, it can be limited to up to eight approved publisher domains, one per line.'));
    settings.append(trust);
    const currentSourceRules = () => jobSourceRules({ verifiedOnly: verifiedOnly.checked, minRating: Number(minRating.value),
      approvedDomains: approvedDomains.value.split(/[\n,]/).map(value => value.trim()).filter(Boolean) });
    verifiedOnly.onchange = minRating.onchange = () => renderResources();
    settings.append(make('p', 'Jobs run while this case is open. Intervals start after each run finishes. Daily and weekday jobs use local time.'));
    const resources = structuredClone(job?.resources || preset.resources || []);
    if (resources.some(item => item.capture === 'transcript') && !connections.firecrawl?.hasKey) {
      status.textContent = 'Save a Firecrawl key in Research providers before running this watch.';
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
        { name: 'savedSource', label: 'Existing saved source', type: 'select', options: [{ value: '', label: 'Choose source' },
          ...getProject().sources.map(item => ({ value: item.id, label: item.title }))] },
        { name: 'capture', label: 'Page capture method', type: 'select', options: [{ value: 'direct', label: 'Fetch directly' }, { value: 'firecrawl', label: 'Firecrawl' }, { value: 'transcript', label: 'YouTube transcript (Firecrawl)' }] },
      ], 'Add resource');
      if (!result) return;
      const record = getProject().evidence.find(item => item.id === result.record);
      const source = getProject().sources.find(item => item.id === result.savedSource);
      const value = result.kind === 'source' ? source?.id : result.kind === 'evidence' ? record?.id : result.value.trim();
      if (!value) throw new Error('Provide a URL, text excerpt, evidence record, or saved source for this resource type.');
      if (result.kind === 'url' && result.capture === 'transcript' && !youtubeWatchURL(value)) throw new Error('Enter a YouTube video link.');
      resources.push({ kind: result.kind, title: result.title.trim() || (result.kind === 'source' ? source?.title : record?.title) || (['rss', 'url'].includes(result.kind) ? new URL(value).hostname : 'Text excerpt'),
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
        const details = make('div');
        const type = resource.capture === 'transcript' ? 'YouTube transcript · Firecrawl' : resource.capture === 'firecrawl' ? 'Firecrawl' : resourceNames[resource.kind];
        const domain = ['url', 'rss'].includes(resource.kind) && validPublicURL(resource.value) ? new URL(resource.value).hostname : '';
        details.append(make('strong', resource.title), make('small', [type, domain].filter(Boolean).join(' · ')));
        if (resource.kind === 'source') {
          const project = getProject();
          const linked = project.sources.find(item => item.id === resource.value);
          const qualification = qualifySavedSource(project, linked, { verifiedOnly: verifiedOnly.checked, minRating: Number(minRating.value) });
          details.append(make('small', qualification.reason));
        } else if (verifiedOnly.checked || Number(minRating.value)) {
          details.append(make('small', 'Will be skipped unless linked as a saved case source.'));
        }
        const remove = button('Remove', () => { resources.splice(index, 1); renderResources(); });
        remove.setAttribute('aria-label', 'Remove ' + resource.title);
        row.append(details, remove);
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
    let monitorQuery = false;
    discovery.className = 'watson-search';
    const query = field('text', job?.discovery?.query || preset.discovery?.query || ''); query.maxLength = 300;
    const domain = field('text', job?.discovery?.domain || preset.discovery?.domain || ''); domain.maxLength = 200; domain.placeholder = 'Any domain';
    const limit = select(Array.from({length: 20}, (_, index) => [String(index + 1), String(index + 1)]), String(job?.discovery?.limit || 10));
    const backends = [['brave', 'Brave Search'], ['firecrawl', 'Firecrawl Search'], ['model', 'OpenAI model web search']];
    const available = name => name === 'model'
      ? isWatsonEnabled() && provider.value === 'openai' && Boolean(connections.openai?.hasKey)
      : Boolean(connections[name]?.hasKey);
    const backend = select([['', 'Set up a search provider'], ...backends], job?.discovery?.backend || (job?.discovery ? 'brave' : backends.find(([name]) => available(name))?.[0]));
    const mode = select([['web', 'Web'], ['news', 'News']], job?.discovery?.mode || 'web');
    const freshness = select([['any', 'Any time'], ['hour', 'Past hour'], ['day', 'Past 24 hours'], ['week', 'Past week']], job?.discovery?.freshness || 'any');
    const searchFilters = createFilterPopover(searchFirst ? 'research-search-filters' : 'research-monitor-filters',
      { title: 'Web search filters' });
    const searchChips = make('div');
    function resetSearchFilters() {
      freshness.value = 'any';
      domain.value = '';
      limit.value = '10';
      syncSearchFilters();
    }
    function syncSearchFilters() {
      const chips = [];
      if (freshness.value !== 'any') chips.push({ label: 'Time · ' + freshness.selectedOptions[0].textContent,
        remove: () => { freshness.value = 'any'; syncSearchFilters(); } });
      if (domain.value.trim()) chips.push({ label: 'Domain · ' + domain.value.trim(),
        remove: () => { domain.value = ''; syncSearchFilters(); } });
      if (limit.value !== '10') chips.push({ label: 'Maximum results · ' + limit.value,
        remove: () => { limit.value = '10'; syncSearchFilters(); } });
      searchFilters.setCount(chips.length);
      renderFilterChips(searchChips, chips, { clear: resetSearchFilters });
    }
    const searchSettings = () => ({ backend: backend.value, query: query.value.trim(), domain: domain.value.trim().toLowerCase(), limit: Number(limit.value), mode: mode.value, freshness: freshness.value });
    function refreshSearchOptions() {
      mode.options[1].disabled = backend.value !== 'brave';
      if (mode.selectedOptions[0].disabled) mode.value = 'web';
      for (const option of freshness.options) {
        option.disabled = option.value === 'hour' ? backend.value !== 'firecrawl' : option.value !== 'any' && backend.value === 'model';
      }
      if (freshness.selectedOptions[0].disabled) freshness.value = 'any';
      syncSearchFilters();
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
    const providersButton = button('Set up a search provider', openResearchSettings);
    const syncProviderSettings = async () => {
      if (caseId !== getProject().id || !isAvailable() || !setup.isConnected && searchForm !== setup) return;
      const savedConnections = await desktop.gumshoeConnections();
      if (caseId !== getProject().id) return;
      connections = savedConnections;
      const currentModel = provider.value;
      provider.replaceChildren(...modelOptions().map(([id, name]) => new Option(name, id)));
      provider.value = [...provider.options].some(option => option.value === currentModel) ? currentModel : '';
      refreshAnalysisAvailability();
      refreshSearchProviders();
      refreshSearchOptions();
      syncSearchAvailability();
    };
    if (searchFirst) refreshSearchConnections = syncProviderSettings;
    else refreshEditorConnections = syncProviderSettings;
    if (!searchFirst) discovery.open = Boolean(job?.discovery);
    const preview = make('section');
    preview.className = 'watson-search-results';
    const recentSearches = make('details');
    const recentList = make('ul');
    recentSearches.append(make('summary', 'Recent searches'), recentList);
    function loadSearch(config) {
      query.value = config.query;
      domain.value = config.domain;
      backend.value = config.backend;
      mode.value = config.mode;
      freshness.value = config.freshness;
      limit.value = String(config.limit);
      refreshSearchOptions();
      syncSearchAvailability();
      resourceUpdates.length = 0;
      preview.replaceChildren();
    }
    function startMonitor(config) {
      monitorQuery = true;
      task.value = 'web';
      taskGuidance.textContent = taskHelp.web;
      settings.hidden = sourcePanel.hidden = footer.hidden = false;
      if (schedule.value === 'manual') { schedule.value = 'interval'; showSchedule(); }
      title.value = config.query.slice(0, 180);
      goal.value = config.query;
      renderPrompt();
      heading.textContent = 'Save search monitor';
      status.textContent = '';
      title.focus();
    }
    function renderRecentSearches() {
      const entries = getProject().gumshoeJobs?.searchHistory || [];
      recentSearches.hidden = !entries.length;
      recentSearches.firstElementChild.textContent = 'Recent searches (' + entries.length + ')';
      recentList.replaceChildren(...entries.map(config => {
        const row = make('li');
        row.append(make('strong', config.query), make('small',
          [config.backend === 'brave' ? 'Brave Search' : 'Firecrawl', config.mode === 'news' ? 'News' : 'Web',
            config.domain || 'Any domain', [...freshness.options].find(option => option.value === config.freshness)?.textContent].join(' · ')),
          button('Run again', () => { loadSearch(config); search.click(); }),
          ...(config.snapshot ? [button('View results', () => { loadSearch(config); return runSearch(config.snapshot); })] : []),
          button('Save as job', async () => {
            loadSearch(config);
            if (config.snapshot) await runSearch(config.snapshot);
            startMonitor(config);
          }));
        return row;
      }));
    }
    const search = button('Search now', () => runSearch());
    async function runSearch(snapshot) {
      const config = searchSettings();
      if (!config.query) { query.focus(); preview.textContent = 'Enter a search query.'; return; }
      if (!['brave', 'firecrawl'].includes(config.backend)) { preview.textContent = 'Choose Brave Search or Firecrawl to preview results.'; return; }
      search.disabled = true;
      status.textContent = '';
      preview.textContent = 'Searching...';
      try {
        const result = snapshot || await desktop.searchWatson(config);
        if ((!preview.isConnected && searchForm !== setup) || caseId !== getProject().id || JSON.stringify(config) !== JSON.stringify(searchSettings())) return;
        if (searchFirst && !snapshot) {
          try {
            edit(project => rememberResearchSearch(project, config, result));
            renderRecentSearches();
          } catch (error) {
            status.textContent = 'Results are available, but the search could not be saved. ' + error.message;
          }
        }
        const toolbar = make('div');
        toolbar.className = 'watson-results-toolbar';
        const count = result.results.length;
        const countLabel = make('p', count ? count + (count === 1 ? ' result' : ' results') + (result.limitReached ? ' · Limit reached' : '') : 'No matching results.');
        countLabel.setAttribute('role', 'status');
        if (!count) {
          const narrowed = config.domain || config.freshness !== 'any' || config.limit !== 10;
          toolbar.append(narrowed ? button('Clear filters and search again', () => {
            resetSearchFilters();
            return runSearch();
          }) : button('Edit search query', () => query.focus()));
        }
        const hits = make('div');
        hits.className = 'watson-result-items';
        toolbar.append(countLabel, resourceCount, layoutSwitch(hits));
        if (!job) toolbar.append(iconButton('Monitor this search', 'clock', () => startMonitor(config)));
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
            if (source) return viewSource(source.id);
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
          const add = iconButton(searchFirst ? 'Include in new job' : 'Add to this job', 'plus', () => {
            if (resources.length >= 20) throw new Error('This job already has 20 sources.');
            if (!resource) {
              addedResource = { kind: 'url', title: resultTitle, value: hit.url, capture: 'direct' };
              resources.push(addedResource);
              renderResources();
            }
            if (searchFirst) {
              settings.hidden = sourcePanel.hidden = footer.hidden = false;
              if (!monitorQuery) {
                task.value = 'capture';
                taskGuidance.textContent = taskHelp.capture;
                if (!title.value) title.value = 'Capture · ' + config.query.slice(0, 170);
                if (!goal.value) goal.value = 'Capture selected search results.';
                heading.textContent = 'New capture job';
              }
            }
            more.open = false;
            remove.focus();
          });
          menu.append(iconButton('Open original', 'external', () => { more.open = false; summary.focus(); return open(); }), add);
          if (searchFirst) menu.append(button('Add to an existing job…', async () => {
            const choices = current().filter(item => !item.lead && !item.archived && !item.startedAt && item.resources.length < 20);
            if (!choices.length) throw new Error('Create a job or make room in an existing job first.');
            const picked = await form('Add search result to a job', [{
              name: 'job', label: 'Job', type: 'select', options: choices.map(item => ({ value: item.id, label: item.title })),
            }], 'Add to job');
            if (!picked || getProject().id !== caseId) return;
            const destination = current().find(item => item.id === picked.job && !item.lead && !item.archived && !item.startedAt);
            if (!destination) throw new Error('This job is no longer available.');
            updateJob(destination.id, saved => {
              if (saved.resources.some(item => item.kind === 'url' && canonicalURL(item.value) === canonicalURL(hit.url))) return;
              if (saved.resources.length >= 20) throw new Error('This job already has twenty resources.');
              saved.resources.push({ id: crypto.randomUUID(), kind: 'url', title: resultTitle.slice(0, 200), value: hit.url, capture: 'direct' });
            }, true);
            more.open = false;
            summary.focus();
            status.textContent = 'Source added to ' + destination.title + '.';
          }));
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
      finally { syncSearchAvailability(); }
    }
    for (const control of [query, domain, limit, mode, freshness, backend, provider]) control.addEventListener('input', () => {
      resourceUpdates.length = 0;
      preview.replaceChildren();
    });
    const searchBar = make('div');
    searchBar.className = 'watson-search-bar';
    search.className = 'primary';
    function syncSearchAvailability() {
      search.disabled = !['brave', 'firecrawl'].includes(backend.value) || !available(backend.value);
      providersButton.hidden = !search.disabled || backend.value === 'model';
    }
    syncSearchAvailability();
    backend.addEventListener('change', syncSearchAvailability);
    provider.addEventListener('change', syncSearchAvailability);
    searchBar.append(label('Search query', query), search);
    query.onkeydown = event => {
      if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); search.click(); }
    };
    const filters = make('div');
    filters.className = 'watson-search-filter-bar';
    const timeWindow = label('Time window', freshness);
    if (!searchFirst) searchFilters.body.append(timeWindow);
    searchFilters.body.append(label('Approved domain (optional)', domain), label('Maximum results', limit),
      make('small', 'Changes apply on the next search.'));
    filters.append(label('Search provider', backend), label('Search type', mode));
    if (searchFirst) filters.append(timeWindow);
    filters.append(searchFilters.trigger, searchFilters.panel);
    freshness.onchange = limit.onchange = syncSearchFilters;
    domain.oninput = syncSearchFilters;
    if (!searchFirst) discovery.append(make('summary', 'Web search'));
    discovery.append(searchBar, filters, searchChips, providersButton);
    if (searchFirst) {
      recentSearches.className = 'research-recent-searches';
      renderRecentSearches();
      discovery.append(recentSearches);
    }
    discovery.append(preview);
    sourcePanel.append(make('h3', 'Watched sources'), resourceList, addResource, label('Import text excerpt', importer),
      make('p', 'Selected sources and case context are sent to the job model during analysis.'));
    renderResources();
    const footer = make('footer'), save = make('button', 'Save job'); save.className = 'primary'; save.type = 'submit';
    footer.append(button('Cancel', searchFirst ? () => {
      monitorQuery = false;
      status.textContent = '';
      settings.hidden = sourcePanel.hidden = footer.hidden = true;
      heading.textContent = 'Search the web';
      query.focus();
    } : showList), save);
    footer.className = 'watson-editor-footer';
    settings.hidden = sourcePanel.hidden = footer.hidden = searchFirst;
    if (searchFirst || job?.discovery) setup.append(discovery, settings, sourcePanel, footer);
    else setup.append(settings, sourcePanel, discovery, footer);
    body.append(setup);
    if (searchFirst) { searchForm = setup; query.focus(); }
    else title.focus();
    setup.onsubmit = event => {
      event.preventDefault();
      try {
        const includeDiscovery = query.value.trim() && (!searchFirst || monitorQuery);
        if (monitorQuery && !query.value.trim()) {
          status.textContent = 'Enter the search query to monitor.';
          query.focus();
          return;
        }
        if (includeDiscovery) {
          if (domain.value.trim() && !isDiscoveryDomain(searchSettings().domain)) {
            status.textContent = 'Enter a domain such as example.com, or leave the domain blank to search the public web.';
            domain.focus();
            return;
          }
          if (!verifiedOnly.checked && !Number(minRating.value)) {
            if (backend.value === 'model' && provider.value !== 'openai') throw new Error('Choose a saved OpenAI model for model web search.');
            if (backend.value !== 'model' && !connections[backend.value]?.hasKey) throw new Error('Save a key for the selected search provider in Research providers.');
          }
        }
        const enabled = [...output].filter(([, check]) => check.checked).map(([id]) => id);
        if (task.value !== 'capture' && enabled.some(id => id !== 'capture') && !provider.value) throw new Error('Choose a saved model connection.');
        const candidate = newJob({ title: title.value, task: task.value, goal: goal.value, instructions: instructions.value,
          output: enabled, provider: provider.value, model: (provider.value === job?.provider ? job?.model : connections[provider.value]?.model) || connections[provider.value]?.model, destination: destination.value, resources,
          sourceRules: currentSourceRules(), schedule: schedule.value === 'interval' ? { kind: 'interval', every: Number(every.value), unit: unit.value } : { kind: schedule.value, time: time.value }, discovery: includeDiscovery ? searchSettings() : null });
        if (caseId !== getProject().id) throw new Error('The case changed.');
        if (job) updateJob(job.id, saved => {
          if (saved.startedAt) throw new Error('Wait for the current run before editing this job.');
          const { id, captures, runs, findings, paused, archived } = saved;
          if (JSON.stringify(saved.discovery) !== JSON.stringify(candidate.discovery) || JSON.stringify(saved.sourceRules) !== JSON.stringify(candidate.sourceRules)) {
            for (const run of runs) if (run.search) run.search.retryURLs = [];
          }
          delete saved.sourceRules;
          Object.assign(saved, candidate, { id, captures, runs, findings, paused, archived, nextRunAt: paused ? null : candidate.nextRunAt });
        }, true);
        else edit(project => jobsState(project).jobs.push(candidate));
        jobFilter = 'all';
        selectedId = job?.id || candidate.id;
        if (searchFirst) {
          monitorQuery = false;
          settings.hidden = sourcePanel.hidden = footer.hidden = true;
          title.value = goal.value = '';
          resources.length = 0;
          renderResources();
        }
        showList();
      } catch (error) { status.textContent = error.message; }
    };
  }

  let reviewJobId = '', reviewJobGroup = [], reviewCombined = false, reviewRun = '', reviewQuery = '', reviewSelection = null, reviewVersion = null, reviewFindingId = null;
  const reviewLayouts = ['compact', 'list', 'grid'];
  let reviewLayout = localStorage.getItem('research-review-layout');
  if (!reviewLayouts.includes(reviewLayout)) reviewLayout = 'compact';
  let visibleReviewContext = null;
  const reviewNotice = make('div');
  reviewNotice.className = 'research-review-toast';
  const reviewNoticeText = make('span');
  reviewNoticeText.className = 'research-review-message';
  reviewNoticeText.setAttribute('role', 'status');
  const reviewNoticeActions = make('div');
  reviewNoticeActions.className = 'research-review-toast-actions';
  reviewNotice.append(reviewNoticeText, reviewNoticeActions);
  reviewNotice.hidden = true;
  let noticeTimer;
  function clearReviewNotice() {
    clearTimeout(noticeTimer);
    reviewNotice.hidden = true;
    delete reviewNotice.dataset.open;
    delete reviewNotice.dataset.closing;
    reviewNoticeText.textContent = '';
    reviewNoticeActions.replaceChildren();
  }
  function scheduleReviewNotice() {
    clearTimeout(noticeTimer);
    if (!reviewNotice.hidden && !reviewNotice.matches(':hover, :focus-within')) {
      noticeTimer = setTimeout(() => {
        reviewNotice.dataset.closing = '';
        noticeTimer = setTimeout(clearReviewNotice, 150);
      }, 7850);
    }
  }
  for (const event of ['pointerenter', 'focusin']) reviewNotice.addEventListener(event, () => {
    clearTimeout(noticeTimer);
    delete reviewNotice.dataset.closing;
  });
  for (const event of ['pointerleave', 'focusout']) reviewNotice.addEventListener(event, () => queueMicrotask(scheduleReviewNotice));
  function notifyReview(message, actions = []) {
    clearReviewNotice();
    reviewNotice.hidden = false;
    reviewNotice.dataset.open = '';
    reviewNoticeText.textContent = message;
    for (const [label, handler] of actions) reviewNoticeActions.append(button(label, handler));
    scheduleReviewNotice();
  }
  const contextRequests = new Map();
  const capturePending = (job, capture) => reviewedJobVersion(capture) !== capture.versions.at(-1) ||
    job.findings.some(item => item.state === 'pending' && item.captureKey === capture.key);
  const sameCapture = (row, key = reviewSelection) => key?.job === row.job.id && key.capture === row.capture.key;

  function review(job, runAt = '') {
    reviewJobGroup = [];
    reviewCombined = false;
    openReview(job.id, runAt);
  }

  function openReview(jobId, runAt = '') {
    clearReviewNotice();
    reviewJobId = jobId;
    reviewRun = runAt;
    reviewQuery = '';
    showReview();
    body.querySelector('.research-capture-list [aria-current="true"]')?.focus();
  }

  function showReview(confirmation = '') {
    view = 'review';
    syncTabs();
    heading.textContent = 'Review findings';
    status.textContent = confirmation;
    refreshReview.hidden = true;
    visibleReviewContext = null;
    const jobs = current();
    const group = new Set(reviewJobGroup.filter(id => jobs.some(job => job.id === id)));
    let groupOption = ':selected-jobs';
    while (jobs.some(job => job.id === groupOption)) groupOption += ':';
    const filteredJob = jobs.find(item => item.id === reviewJobId);
    if (!filteredJob) reviewJobId = reviewRun = '';
    const run = filteredJob?.runs.find(item => item.at === reviewRun);
    if (!run) reviewRun = '';
    const matches = new Map(run?.reviewItems?.map(item => [item.key, item]));
    const query = reviewQuery.trim().toLowerCase();
    const pendingRows = jobs.flatMap(job => job.captures.filter(capture => capturePending(job, capture))
      .map(capture => ({ job, capture })));
    const rows = pendingRows.filter(({ job, capture }) =>
      (reviewCombined ? group.has(job.id) : !reviewJobId || job.id === reviewJobId)
      && (!run || capture.versions.some(version => matchesVersion(version, matches.get(capture.key))))
      && (!query || [capture.title, capture.url, job.title].some(value => value.toLowerCase().includes(query))))
      .sort((a, b) => b.capture.versions.at(-1).at.localeCompare(a.capture.versions.at(-1).at));
    const split = make('div');
    split.className = 'research-split';
    const queue = make('section');
    queue.className = 'research-queue research-review-queue';
    const queueTitle = make('h3', 'Sources to review');
    const count = make('p', filterResultText(rows.length, pendingRows.length, 'source'));
    count.className = 'research-filter-count';
    count.setAttribute('role', 'status');
    const reviewFilters = createFilterPopover('research-review-filters', { title: 'Review filters' });
    function rerenderReviewFilters(controlLabel) {
      showReview();
      const nextPanel = document.getElementById(reviewFilters.panel.id);
      nextPanel?.showPopover();
      const control = [...(nextPanel?.querySelectorAll('select') || [])].find(item => item.getAttribute('aria-label') === controlLabel);
      control?.focus();
    }
    function resetReviewFilters() {
      reviewCombined = false;
      reviewJobId = reviewRun = reviewQuery = '';
      reviewVersion = reviewFindingId = null;
      showReview();
      body.querySelector('[aria-label="Find a source"]')?.focus();
    }
    const jobFilter = select([['', 'All jobs'], ...(group.size || reviewCombined ? [[groupOption, 'Selected jobs (' + group.size + ')']] : []),
      ...jobs.map(job => [job.id, job.title + (job.archived ? ' · Archived' : '')])], reviewCombined ? groupOption : reviewJobId);
    jobFilter.setAttribute('aria-label', 'Filter by job');
    jobFilter.onchange = () => {
      reviewCombined = jobFilter.value === groupOption;
      reviewJobId = reviewCombined ? '' : jobFilter.value;
      reviewRun = '';
      reviewVersion = reviewFindingId = null;
      rerenderReviewFilters('Filter by job');
    };
    const runFilter = select([['', 'All runs'], ...(filteredJob?.runs || []).filter(entry => entry.reviewItems?.length).map(entry => [entry.at, dateLabel(entry.at)])], reviewRun);
    runFilter.setAttribute('aria-label', 'Filter by run');
    runFilter.onchange = () => {
      reviewRun = runFilter.value;
      reviewVersion = reviewFindingId = null;
      rerenderReviewFilters('Filter by run');
    };
    const find = field('search', reviewQuery);
    find.placeholder = 'Find a source';
    find.setAttribute('aria-label', 'Find a source');
    function filterSources(event) {
      if (event.isComposing) return;
      const { selectionStart, selectionEnd } = find;
      reviewQuery = find.value;
      showReview();
      const replacement = body.querySelector('[aria-label="Find a source"]');
      replacement.focus();
      replacement.setSelectionRange(selectionStart, selectionEnd);
    }
    find.oninput = filterSources;
    find.oncompositionend = filterSources;
    const controls = make('div');
    controls.className = 'research-queue-filters';
    controls.append(find, reviewFilters.trigger, reviewFilters.panel);
    reviewFilters.body.append(label('Job', jobFilter));
    if (filteredJob && runFilter.options.length > 1) reviewFilters.body.append(label('Run', runFilter));
    const chips = make('div');
    const activeFilters = [];
    if (reviewJobId || reviewCombined) activeFilters.push({ label: 'Job · ' + jobFilter.selectedOptions[0].textContent,
      remove: () => {
        reviewCombined = false; reviewJobId = reviewRun = ''; reviewVersion = reviewFindingId = null;
        showReview(); body.querySelector('[aria-label="Find a source"]')?.focus();
      } });
    if (reviewRun) activeFilters.push({ label: 'Run · ' + runFilter.selectedOptions[0].textContent,
      remove: () => { reviewRun = ''; reviewVersion = reviewFindingId = null; showReview(); body.querySelector('[aria-label="Find a source"]')?.focus(); } });
    if (query) activeFilters.push({ label: 'Search · ' + reviewQuery.trim(),
      remove: () => { reviewQuery = ''; showReview(); body.querySelector('[aria-label="Find a source"]')?.focus(); } });
    reviewFilters.setCount(activeFilters.length);
    renderFilterChips(chips, activeFilters, { clear: resetReviewFilters });
    const list = make('div');
    list.className = 'research-capture-list';
    const layouts = make('div');
    layouts.className = 'watson-layout-switch research-review-layout';
    layouts.setAttribute('role', 'group');
    layouts.setAttribute('aria-label', 'Review layout');
    for (const layout of reviewLayouts) {
      const control = button(layout[0].toUpperCase() + layout.slice(1), () => {
        if (reviewLayout === layout) return;
        reviewLayout = layout;
        localStorage.setItem('research-review-layout', layout);
        renderQueue();
        list.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
      });
      control.dataset.reviewLayout = layout;
      layouts.append(control);
    }
    queue.append(iconButton('Back to jobs', 'back', () => {
      showList();
      body.querySelector('.is-selected .watson-job-name button')?.focus();
    }), queueTitle, controls, chips, count, layouts, list);
    const detail = make('section');
    detail.className = 'research-detail';
    const oldScroll = body.querySelector('.research-capture-list')?.scrollTop || 0;
    split.append(queue, detail);
    body.replaceChildren(split);
    const selectedRow = rows.find(row => sameCapture(row)) || rows[0];
    const pendingProposals = row => row.job.findings.filter(item => item.state === 'pending' && item.captureKey === row.capture.key);
    function selectedSnapshot(row, proposals = pendingProposals(row)) {
      const capture = row.capture;
      const latest = capture.versions.at(-1);
      return (sameCapture(row) && capture.versions.find(item => matchesVersion(item, reviewVersion)))
        || capture.versions.findLast(item => matchesVersion(item, matches.get(capture.key)))
        || (latest === reviewedJobVersion(capture) && capture.versions.findLast(item => proposals.some(proposal => matchesVersion(item, proposal))))
        || latest;
    }

    function renderQueue() {
      for (const control of layouts.children) control.setAttribute('aria-pressed', String(control.dataset.reviewLayout === reviewLayout));
      list.dataset.layout = reviewLayout;
      list.replaceChildren(...rows.map(row => {
        const control = button('', () => {
          if (sameCapture(row)) return;
          reviewSelection = { job: row.job.id, capture: row.capture.key };
          reviewVersion = reviewFindingId = null;
          showReview();
          body.querySelector('.research-capture-list [aria-current="true"]')?.focus();
        });
        control.className = 'research-queue-row';
        control.setAttribute('aria-current', String(sameCapture(row)));
        control.title = row.capture.title;
        if (reviewLayout !== 'compact') {
          const thumbnailVersion = selectedSnapshot(row);
          const media = !thumbnailVersion.private && validPublicURL(row.capture.url)
            ? previewMedia(row.capture.url, undefined, { controls: false, root: list })
            : make('span', thumbnailVersion.private ? 'Private' : 'Captured text');
          media.classList.add('watson-preview-media', 'research-queue-thumbnail');
          media.setAttribute('aria-hidden', 'true');
          control.append(media);
        }
        const copy = make('span');
        copy.className = 'research-queue-copy';
        copy.append(make('strong', row.capture.title || 'Untitled source'), make('small', row.job.title + ' · ' +
          (row.capture.reviewed ? 'Updated capture' : 'New capture')));
        control.append(copy);
        return control;
      }));
    }
    if (!selectedRow) {
      renderQueue();
      detail.append(make('p', pendingRows.length ? 'Nothing waiting for review in this view.' : 'Nothing waiting for review.'));
      if (pendingRows.length && activeFilters.length) detail.append(button('Clear filters', resetReviewFilters));
      detail.append(reviewNotice);
      return;
    }
    if (!sameCapture(selectedRow)) reviewVersion = reviewFindingId = null;
    const { job, capture } = selectedRow;
    const ownerGeneration = generation;
    reviewSelection = { job: job.id, capture: capture.key };
    renderQueue();
    list.scrollTop = oldScroll;
    const latest = capture.versions.at(-1);
    const reviewed = reviewedJobVersion(capture);
    const proposals = pendingProposals(selectedRow);
    const version = selectedSnapshot(selectedRow, proposals);
    const pending = proposals.filter(item => matchesVersion(version, item));
    const contextKey = JSON.stringify([ownerGeneration, job.id, capture.key, version.hash, version.at]);
    visibleReviewContext = contextKey;
    const isSameReview = () => ownerGeneration === generation && view === 'review' && isVisible() && visibleReviewContext === contextKey;
    const hasPublicSource = !version.private && validPublicURL(capture.url);
    const kind = captureContentKind(capture, version);
    const searchExcerpt = !version.private && (version.searchExcerpt || (version === latest && capture.searchExcerpt));
    const panel = make('article');
    panel.className = 'gumshoe-job-capture research-review-content';
    panel.dataset.captureKey = capture.key;
    panel.dataset.captureVersion = versionChoice(capture, version);
    const versionPicker = select([...capture.versions].reverse().map(item => [
      versionChoice(capture, item), dateLabel(item.at) + (item === latest ? ' · Latest' : '') + (item === reviewed ? ' · Reviewed' : ''),
    ]), versionChoice(capture, version));
    versionPicker.onchange = () => {
      const chosen = capture.versions.find(item => versionChoice(capture, item) === versionPicker.value);
      reviewVersion = chosen ? { hash: chosen.hash, captureAt: chosen.at } : null;
      reviewFindingId = null;
      showReview();
      body.querySelector('[aria-label="Captured version"]').focus();
    };
    versionPicker.setAttribute('aria-label', 'Captured version');
    const title = make('h3', capture.title || 'Untitled source');
    const pageDescription = make('div');
    pageDescription.hidden = true;
    panel.append(title);
    const sourceHeader = make('div');
    sourceHeader.className = 'research-selected-source';
    const sourceMeta = make('div');
    sourceMeta.className = 'research-selected-meta';
    sourceMeta.append(make('p', job.title + ' · ' + dateLabel(version.at) + (version.private ? ' · Private' : '')));
    if (capture.reportedDate) sourceMeta.append(make('p', 'Reported date ' + capture.reportedDate));
    sourceHeader.append(sourceMeta);
    if (hasPublicSource) {
      sourceMeta.append(iconButton('Open original', 'external', () => desktop.openResearchURL(capture.url)));
      const media = previewMedia(capture.url, data => {
        const fullTitle = typeof data.title === 'string' ? data.title.trim() : '';
        if (fullTitle.length > capture.title.length && /(?:\.{3}|…)\s*$/u.test(capture.title)
          && isCaptureHeadline(fullTitle, capture.title)) title.textContent = fullTitle;
        const description = typeof data.description === 'string' ? resultExcerpt(data.description).slice(0, 800) : '';
        if (kind === 'headline' && !searchExcerpt && description && !isCaptureHeadline(description, title.textContent)) {
          pageDescription.replaceChildren(make('p', 'Page description'), make('blockquote', description));
          pageDescription.hidden = false;
        }
      }, { controls: false, root: panel });
      media.classList.add('research-inline-preview');
      media.setAttribute('aria-hidden', 'true');
      sourceHeader.append(media);
    }
    panel.append(sourceHeader);
    const earlier = capture.versions.slice(0, capture.versions.indexOf(version));
    const baseline = (earlier.includes(reviewed) && reviewed) || earlier.at(-1);
    let selectedExcerpt = '';
    if (baseline) {
      const comparison = make('section');
      comparison.className = 'research-capture-change';
      comparison.append(make('h4', 'What changed'));
      let prefix = 0;
      while (prefix < Math.min(baseline.text.length, version.text.length) && baseline.text[prefix] === version.text[prefix]) prefix++;
      let start = Math.max(0, prefix - 70);
      const boundary = version.text.lastIndexOf(' ', start);
      if (boundary >= 0) start = boundary + 1;
      selectedExcerpt = version.text.slice(start, start + 600);
      comparison.append(make('strong', 'Before · ' + dateLabel(baseline.at)), make('blockquote', baseline.text.slice(start, start + 600)),
        make('strong', 'After · ' + dateLabel(version.at)), make('blockquote', selectedExcerpt));
      panel.append(comparison);
    }
    const context = make('section');
    context.className = 'research-capture-context';
    context.dataset.contentKind = kind;
    const contextTitles = { article: 'Captured article', excerpt: version.contentKind === 'excerpt' ? 'Search excerpt' : 'Captured excerpt',
      headline: 'Headline only', transcript: 'Captured transcript' };
    context.append(make('h4', contextTitles[kind]));
    if (kind === 'headline') {
      if (searchExcerpt && resultExcerpt(searchExcerpt).toLowerCase() !== resultExcerpt(capture.title).toLowerCase()) {
        context.append(make('p', 'Search result excerpt'), make('blockquote', searchExcerpt));
      }
      context.append(pageDescription, make('p', 'Article text is unavailable in this capture.'));
    } else if (version.text !== selectedExcerpt) {
      const excerpt = version.text.slice(0, 600);
      if (!baseline) {
        const preview = make('div', excerpt);
        preview.className = 'research-captured-text';
        context.append(preview);
      }
      if (baseline || excerpt !== version.text) {
        const article = make('div', version.text);
        article.className = 'research-captured-text';
        const fullText = make('details');
        fullText.append(make('summary', 'Read full capture'), article);
        context.append(fullText);
      }
    }
    if (version === latest && hasPublicSource && ['headline', 'excerpt'].includes(kind) && fetchReviewContext) {
      const requestStatus = make('p');
      requestStatus.className = 'research-context-status';
      requestStatus.setAttribute('role', 'status');
      const getArticle = button('Fetch article text', async () => {
        if (contextRequests.has(contextKey)) return;
        const token = crypto.randomUUID();
        const isCurrent = () => ownerGeneration === generation && contextRequests.get(contextKey) === token;
        contextRequests.set(contextKey, token);
        getArticle.disabled = true;
        requestStatus.textContent = 'Fetching article text…';
        try {
          const observation = await fetchReviewContext(job, capture, version, { token, isCurrent });
          if (!isCurrent() || !isSameReview()) return;
          contextRequests.delete(contextKey);
          reviewVersion = { hash: observation.hash, captureAt: observation.at };
          reviewFindingId = null;
          showReview('Article text captured.');
          body.querySelector('[aria-label="Captured version"]')?.focus({ preventScroll: true });
        } catch (error) {
          if (!isCurrent() || !isSameReview()) return;
          const activeStatus = body.querySelector('.research-context-status');
          if (activeStatus) activeStatus.textContent = error.message;
        } finally {
          if (isCurrent()) contextRequests.delete(contextKey);
          if (isSameReview() && !contextRequests.has(contextKey)) {
            const activeButton = body.querySelector('.research-fetch-context');
            if (activeButton) activeButton.disabled = false;
          }
        }
      });
      getArticle.className = 'research-fetch-context';
      if (contextRequests.has(contextKey)) {
        getArticle.disabled = true;
        requestStatus.textContent = 'Fetching article text…';
      }
      context.append(getArticle, requestStatus);
    }
    panel.append(context, label('Captured version', versionPicker));
    detail.append(panel);

    function decide(action, finding, targetId) {
      if (ownerGeneration !== generation) throw new Error('The investigation changed. Reopen the review.');
      let sourceId, previousReviewed, previousReviewedAt, previousDecisionId;
      apply(project => {
        const activeJob = jobsState(project).jobs.find(item => item.id === job.id);
        const activeCapture = activeJob?.captures.find(item => item.key === capture.key);
        const activeFinding = finding && activeJob?.findings.find(item => item.id === finding.id && item.state === 'pending' && item.hash === finding.hash);
        const activeVersion = activeCapture?.versions.findLast(item => matchesVersion(item, { hash: version.hash, captureAt: version.at }));
        if (!activeVersion || JSON.stringify(activeVersion) !== JSON.stringify(version)
          || (finding && (!activeFinding || JSON.stringify(activeFinding) !== JSON.stringify(finding)))) {
          throw new Error('This capture or proposal changed. Refresh the review.');
        }
        if (!finding && action === 'dismiss' && activeCapture.versions.at(-1) !== activeVersion) {
          throw new Error('Select the latest captured version to mark this source reviewed.');
        }
        previousReviewed = activeCapture.reviewed;
        previousReviewedAt = activeCapture.reviewedAt;
        previousDecisionId = activeCapture.reviewDecisionId;
        sourceId = reviewJobCapture(project, activeJob, activeCapture, version.hash, { action, targetId, finding: activeFinding, versionAt: version.at });
      });
      const confirmed = { capture: 'Source saved.',
        attach: 'Citation attached to evidence.', evidence: 'Evidence card created.', timeline: 'Timeline updated.',
        claims: 'Context added to claim.', update: 'Evidence card updated.', person: 'Person created.',
        organization: 'Organization created.', dismiss: finding ? 'Proposal dismissed.' : 'Source marked reviewed.' };
      const saved = current().find(item => item.id === job.id);
      const retained = saved?.captures.find(item => item.key === capture.key);
      if (!retained || !capturePending(saved, retained)) {
        const index = rows.indexOf(selectedRow);
        const next = rows[index + 1] || rows[index - 1];
        reviewSelection = next ? { job: next.job.id, capture: next.capture.key } : null;
        reviewVersion = reviewFindingId = null;
      }
      const marked = action === 'dismiss' && !finding;
      showReview(action === 'capture' || marked ? '' : confirmed[action]);
      if (action === 'capture') notifyReview(confirmed[action], [['View source', () => {
        if (ownerGeneration !== generation || !getProject().sources.some(source => source.id === sourceId)) {
          throw new Error('This saved source is no longer available.');
        }
        clearReviewNotice();
        return viewSource(sourceId);
      }]]);
      if (marked) {
        const decisionId = retained?.reviewDecisionId;
        const remaining = retained ? pendingProposals({job: saved, capture: retained}) : [];
        const actions = [['Undo', () => {
          if (ownerGeneration !== generation) throw new Error('The investigation changed. Reopen the review.');
          apply(project => {
            const currentJob = jobsState(project).jobs.find(item => item.id === job.id);
            const currentCapture = currentJob?.captures.find(item => item.key === capture.key);
            if (!currentCapture || !decisionId || currentCapture.reviewDecisionId !== decisionId ||
              currentCapture.reviewed !== version.hash || currentCapture.reviewedAt !== version.at ||
              previousReviewed !== null && !currentCapture.versions.some(item => item.hash === previousReviewed &&
                (previousReviewedAt === undefined || item.at === previousReviewedAt))) {
              throw new Error('This review decision changed. Refresh Review to see the current capture.');
            }
            currentCapture.reviewed = previousReviewed;
            if (previousReviewedAt === undefined) delete currentCapture.reviewedAt;
            else currentCapture.reviewedAt = previousReviewedAt;
            if (previousDecisionId === undefined) delete currentCapture.reviewDecisionId;
            else currentCapture.reviewDecisionId = previousDecisionId;
          });
          reviewSelection = {job: job.id, capture: capture.key};
          reviewVersion = {hash: version.hash, captureAt: version.at};
          reviewFindingId = null;
          showReview();
          notifyReview('Review undone.');
          (body.querySelector('.research-capture-list [aria-current="true"]') || tabs.querySelector('[aria-current]'))?.focus();
        }]];
        if (remaining.length) actions.push(['View proposal', () => {
          if (ownerGeneration !== generation) throw new Error('The investigation changed. Reopen the review.');
          const liveJob = current().find(item => item.id === job.id);
          const liveCapture = liveJob?.captures.find(item => item.key === capture.key);
          const proposal = liveCapture && pendingProposals({job: liveJob, capture: liveCapture})[0];
          const snapshot = proposal && liveCapture.versions.findLast(item => matchesVersion(item, proposal));
          if (!snapshot) throw new Error('This proposal is no longer waiting for review.');
          reviewSelection = {job: job.id, capture: capture.key};
          reviewVersion = {hash: snapshot.hash, captureAt: snapshot.at};
          reviewFindingId = proposal.id;
          showReview();
          body.querySelector('.watson-review-proposal h4')?.focus();
        }]);
        else if (canFollow) actions.push(['Follow this source', () => {
          followSource();
          showReview();
          notifyReview('Source added to the job.');
        }]);
        const count = remaining.length;
        notifyReview(count ? 'Marked reviewed · ' + count + (count === 1 ? ' proposal still pending' : ' proposals still pending') : 'Marked reviewed.', actions);
      }
      (body.querySelector('.research-capture-list [aria-current="true"]') || body.querySelector('[aria-label="Filter by job"]'))?.focus();
    }

    async function chooseTarget() {
      const result = await form('Attach to existing evidence', [{
        name: 'target', label: 'Evidence card', type: 'select', searchLabel: 'Find evidence',
        options: getProject().evidence.map(item => ({ value: item.id, label: item.title })),
      }], 'Attach source');
      if (result) decide('attach', null, result.target);
    }

    const finding = pending.find(item => item.id === reviewFindingId) || pending[0];
    if (pending.length > 1) {
      const proposals = select(pending.map(item => [item.id, item.title]), finding.id);
      proposals.setAttribute('aria-label', 'Watson proposal');
      proposals.onchange = () => {
        reviewFindingId = proposals.value;
        showReview();
        body.querySelector('[aria-label="Watson proposal"]').focus();
      };
      panel.append(label('Watson proposal', proposals));
    }
    if (finding) {
      const row = make('section');
      row.className = 'watson-review-proposal';
      const title = make('h4', finding.title);
      title.tabIndex = -1;
      row.append(title, make('p', 'Watson proposal'), make('blockquote', finding.quote), make('p', finding.reason));
      const jump = version.transcript && transcriptJumpURL(capture.url, version.text, finding.quote);
      if (jump) row.append(button('Jump to quote on YouTube', () => desktop.openResearchURL(jump)));
      const target = getProject().evidence.find(item => item.id === finding.target);
      if (target) row.append(make('p', 'Existing card · ' + target.title));
      if (finding.action === 'timeline') row.append(make('p', 'Date · ' + (finding.previousDate || 'Unknown') + ' → ' + finding.date));
      if (finding.action === 'update') row.append(make('p', 'Current · ' + finding.previous), make('p', 'Proposed · ' + finding.proposedText));
      const action = { attach: 'Attach source', evidence: 'Create cited evidence', timeline: 'Update timeline', claims: 'Add context to claim', update: 'Apply card update' }[finding.action];
      const actions = make('div');
      actions.className = 'watson-review-actions';
      actions.append(button(action, () => decide(finding.action, finding, finding.target), true),
        button('Dismiss proposal', () => decide('dismiss', finding)),
        button('Attach to a different card', async () => {
          const result = await form('Attach to existing evidence', [{
            name: 'target', label: 'Evidence card', type: 'select', searchLabel: 'Find evidence',
            options: getProject().evidence.map(item => ({ value: item.id, label: item.title })),
          }], 'Attach source');
          if (result) decide('attach', finding, result.target);
        }),
        button(target?.type === 'person' ? 'Create separate ' + (target.attributes?.entityKind === 'organization' ? 'organization' : 'person') : 'Create separate evidence',
          () => decide(target?.type === 'person' ? target.attributes?.entityKind === 'organization' ? 'organization' : 'person' : 'evidence', finding)));
      row.append(actions);
      panel.append(row);
    }
    const footer = make('footer');
    footer.className = 'research-decision-bar';
    const more = make('details');
    const summary = make('summary', 'More actions');
    summary.setAttribute('aria-label', 'More actions');
    const menu = make('div');
    more.append(summary, menu);
    menu.append(iconButton('Attach to existing evidence', 'linkAdd', chooseTarget));
    const isWatched = item => ['url', 'rss'].includes(item.kind)
      && canonicalURL(item.capture === 'transcript' ? youtubeWatchURL(item.value) : item.value) === capture.key;
    const canFollow = hasPublicSource && version === latest && !job.lead && !job.archived && !job.resources.some(isWatched);
    function followSource() {
      if (ownerGeneration !== generation) throw new Error('The investigation changed. Reopen the review.');
      edit(project => {
        const saved = jobsState(project).jobs.find(item => item.id === job.id);
        if (!saved || saved.startedAt || saved.archived || active?.jobId === saved.id) throw new Error('This job is unavailable for changes.');
        const liveCapture = saved.captures.find(item => item.key === capture.key);
        const liveVersion = liveCapture?.versions.at(-1);
        if (!liveVersion || liveVersion.private || liveCapture.url !== capture.url || !validPublicURL(liveCapture.url) ||
          JSON.stringify(liveVersion) !== JSON.stringify(version)) {
          throw new Error('This source changed. Refresh Review before following it.');
        }
        if (saved.resources.some(isWatched)) return;
        if (saved.resources.length >= 20) throw new Error('This job already has twenty resources.');
        saved.resources.push({ id: crypto.randomUUID(), kind: 'url', title: liveCapture.title, value: liveCapture.url, capture: 'direct' });
      });
    }
    if (canFollow) menu.append(iconButton('Follow this source', 'clockAdd', () => {
      followSource();
      showReview('Source added to the job.');
    }));
    if (isWatsonEnabled()) menu.append(button('Ask Watson', () => askCapture(capture, version)));
    const index = rows.indexOf(selectedRow);
    const move = offset => {
      const row = rows[index + offset];
      reviewSelection = { job: row.job.id, capture: row.capture.key };
      reviewVersion = reviewFindingId = null;
      showReview();
      body.querySelector('.research-capture-list [aria-current="true"]')?.focus();
    };
    const previous = button('Previous', () => move(-1));
    const next = button('Next', () => move(1));
    labelWithIcon(previous, 'back', '');
    labelWithIcon(next, 'forward', '');
    for (const [control, name] of [[previous, 'Previous'], [next, 'Next']]) {
      control.setAttribute('aria-label', name);
      control.title = name;
    }
    previous.disabled = index === 0;
    next.disabled = index === rows.length - 1;
    const mark = button('Mark reviewed', () => decide('dismiss'));
    mark.disabled = version !== latest || reviewedJobVersion(capture) === version;
    const pagination = make('div');
    pagination.className = 'research-review-pagination';
    pagination.append(previous, make('span', (index + 1) + ' of ' + rows.length), next);
    footer.append(button('Save to Sources', () => decide('capture'), true),
      mark, more, pagination);
    detail.append(reviewNotice, footer);
  }
  function logLine(entry) {
    const line = make('li');
    line.append(make('time', new Date(entry.at).toLocaleTimeString()), make('span', entry.message));
    return line;
  }
  function toggleSchedule(job) {
    if (desktop.webParity) revokeBrowserSchedule(job.id);
    updateJob(job.id, saved => {
      if (saved.archived || saved.schedule.kind === 'manual') return;
      saved.paused = !saved.paused;
      saved.nextRunAt = saved.paused ? null : nextJobRun(saved.schedule);
    }, true);
    render();
  }

  function changeArchive(jobId, archived, ownerGeneration) {
    const job = current().find(item => item.id === jobId);
    if (ownerGeneration !== generation || !job || Boolean(job.archived) === archived) {
      throw new Error('The job changed. Reopen Jobs and try again.');
    }
    if (job.startedAt || active?.jobId === job.id) throw new Error('Wait for the current run to finish.');
    const count = pendingCaptureCount(job);
    if (archived && count && !window.confirm('Archive “' + job.title + '”? ' + count
      + (count === 1 ? ' source is' : ' sources are') + ' awaiting review. You can still review them under Archived.')) return;
    if (ownerGeneration !== generation) throw new Error('The investigation changed. Reopen Jobs.');
    if (desktop.webParity) revokeBrowserSchedule(job.id);
    edit(project => {
      const saved = jobsState(project).jobs.find(item => item.id === jobId);
      if (!saved || Boolean(saved.archived) === archived || (archived && pendingCaptureCount(saved) !== count)) {
        throw new Error('The job changed. Reopen Jobs and try again.');
      }
      if (saved.startedAt || active?.jobId === saved.id) throw new Error('Wait for the current run to finish.');
      saved.archived = archived;
      saved.paused = saved.schedule.kind !== 'manual';
      saved.nextRunAt = null;
    });
    playDeskEvent(archived ? 'items.archive.succeeded' : 'items.restore.succeeded');
    jobFilter = archived ? 'archived' : 'all';
    selectedId = job.id;
    render();
    status.textContent = archived ? 'Job archived.' : job.schedule.kind === 'manual' ? 'Job restored.' : 'Job restored with its schedule paused.';
    body.querySelector('.is-selected .watson-job-name button')?.focus();
  }

  function deleteArchivedJob(jobId, ownerGeneration) {
    const job = current().find(item => item.id === jobId);
    if (ownerGeneration !== generation || !job?.archived || job.startedAt || active?.jobId === jobId) {
      throw new Error('The archived job is unavailable. Reopen Jobs and try again.');
    }
    const count = pendingCaptureCount(job);
    if (!window.confirm('Permanently delete “' + job.title + '”? This removes its run history and job findings, including '
      + count + (count === 1 ? ' source' : ' sources') + ' awaiting review. Sources and evidence saved to the case stay available.')) return;
    if (ownerGeneration !== generation) throw new Error('The investigation changed. Reopen Jobs.');
    edit(project => {
      const jobs = jobsState(project).jobs;
      const index = jobs.findIndex(item => item.id === jobId && item.archived && !item.startedAt
        && active?.jobId !== jobId && pendingCaptureCount(item) === count);
      if (index < 0) throw new Error('Only archived jobs can be deleted.');
      jobs.splice(index, 1);
    });
    render();
    status.textContent = 'Job deleted.';
    playDeskEvent('items.delete.succeeded');
    (body.querySelector('.is-selected .watson-job-name button') || body.querySelector('.watson-jobs-toolbar button'))?.focus();
  }

  function jobMenu(job, ownerGeneration) {
    const menu = make('details');
    menu.className = 'watson-result-more watson-job-menu';
    const summary = make('summary');
    labelWithIcon(summary, 'more', '');
    summary.setAttribute('aria-label', 'More actions for ' + job.title);
    const actions = make('div');
    const remove = iconButton('Delete permanently', 'trash', () => deleteArchivedJob(job.id, ownerGeneration));
    remove.classList.add('danger-text');
    actions.append(iconButton('Restore job', 'undo', () => changeArchive(job.id, false, ownerGeneration)), remove);
    menu.append(summary, actions);
    menu.addEventListener('toggle', () => {
      if (menu.open) for (const other of body.querySelectorAll('.watson-job-menu[open]')) if (other !== menu) other.open = false;
    });
    menu.onkeydown = event => {
      if (event.key === 'Escape' && menu.open) {
        event.preventDefault(); event.stopPropagation(); menu.open = false; summary.focus();
      }
    };
    return menu;
  }

  function render() {
    const ownerGeneration = generation;
    syncTabs();
    heading.textContent = 'Jobs';
    status.textContent = progress;
    const toolbar = make('div');
    toolbar.className = 'watson-jobs-toolbar';
    toolbar.append(iconButton('Search the web', 'search', () => openSection('search')),
      iconButton('New job', 'plus', () => editor()));
    toolbar.lastElementChild.classList.add('primary');
    const split = make('div');
    split.className = 'research-split';
    const queue = make('section');
    queue.className = 'research-queue';
    queue.append(toolbar);
    split.append(queue);
    const scroll = body.querySelector('.gumshoe-job-list')?.scrollTop || 0;
    body.replaceChildren(split);
    const jobs = current();
    const reviewable = new Set(jobs.filter(job => pendingCaptureCount(job)).map(job => job.id));
    for (const id of selectedJobs) if (!reviewable.has(id)) selectedJobs.delete(id);
    if (!jobs.length) { queue.append(make('p', 'Create a job to capture sources or monitor changes while this case is open.')); return; }

    const activeJobs = jobs.filter(job => !job.archived);
    const filters = [
      ['all', 'All jobs', activeJobs],
      ['review', 'Needs review', activeJobs.filter(job => pendingCaptureCount(job))],
      ['attention', 'Needs attention', activeJobs.filter(needsAttention)],
      ['paused', 'Paused', activeJobs.filter(job => job.paused && job.schedule.kind !== 'manual')],
      ['archived', 'Archived', jobs.filter(job => job.archived)],
    ];
    const query = jobQuery.trim().toLowerCase();
    const matchesFilters = job => (!jobTask || job.task === jobTask)
      && (!jobSchedule || job.schedule.kind === jobSchedule)
      && (!query || (job.title + ' ' + job.goal).toLowerCase().includes(query));
    const filterPanel = createFilterPopover('research-jobs-filters', { title: 'Job filters' });
    const search = field('search', jobQuery);
    search.placeholder = 'Find a job';
    search.setAttribute('aria-label', 'Find a job');
    search.maxLength = 300;
    const filterBar = make('div');
    filterBar.className = 'research-filter-bar';
    function focusJobSearch() { body.querySelector('[aria-label="Find a job"]')?.focus(); }
    function resetJobFilters() {
      jobFilter = 'all';
      jobQuery = jobTask = jobSchedule = '';
      render();
      focusJobSearch();
    }
    function applyJobSearch(event) {
      if (event.isComposing) return;
      const { selectionStart, selectionEnd } = search;
      jobQuery = search.value;
      render();
      const replacement = body.querySelector('[aria-label="Find a job"]');
      replacement?.focus();
      replacement?.setSelectionRange(selectionStart, selectionEnd);
    }
    search.oninput = search.oncompositionend = applyJobSearch;
    search.onkeydown = event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      applyJobSearch(event);
    };
    function reopenJobFilters(name) {
      render();
      const nextPanel = document.getElementById(filterPanel.panel.id);
      nextPanel?.showPopover();
      [...(nextPanel?.querySelectorAll('select') || [])].find(control => control.getAttribute('aria-label') === name)?.focus();
    }
    const taskFilter = select([['', 'All job types'], ...Object.entries(taskNames)], jobTask);
    taskFilter.setAttribute('aria-label', 'Filter by job type');
    taskFilter.onchange = () => { jobTask = taskFilter.value; reopenJobFilters('Filter by job type'); };
    const scheduleFilter = select([['', 'All schedules'], ['manual', 'On demand'], ['interval', 'Interval'], ['daily', 'Daily'], ['weekdays', 'Weekdays']], jobSchedule);
    scheduleFilter.setAttribute('aria-label', 'Filter by schedule');
    scheduleFilter.onchange = () => { jobSchedule = scheduleFilter.value; reopenJobFilters('Filter by schedule'); };
    filterPanel.body.append(label('Job type', taskFilter), label('Schedule', scheduleFilter));
    filterBar.append(search, filterPanel.trigger, filterPanel.panel);
    queue.append(filterBar);
    const controls = make('div');
    controls.className = 'watson-job-filters';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Filter jobs');
    for (const [key, label, matching] of filters) {
      const control = button(label + ' (' + matching.filter(matchesFilters).length + ')', () => {
        jobFilter = key;
        render();
        body.querySelector('[aria-pressed="true"]')?.focus();
      });
      control.setAttribute('aria-pressed', String(jobFilter === key));
      controls.append(control);
    }
    queue.append(controls);
    const [, viewLabel, candidates] = filters.find(([key]) => key === jobFilter);
    const visible = candidates.filter(matchesFilters);
    if (!candidates.some(job => job.id === selectedId)) selectedId = visible[0]?.id || null;
    const currentJobHidden = Boolean(selectedId && !visible.some(job => job.id === selectedId));
    const activeFilters = [];
    if (jobFilter !== 'all') activeFilters.push({ label: 'View · ' + viewLabel,
      remove: () => { jobFilter = 'all'; render(); focusJobSearch(); } });
    if (jobTask) activeFilters.push({ label: 'Job type · ' + taskFilter.selectedOptions[0].textContent,
      remove: () => { jobTask = ''; render(); focusJobSearch(); } });
    if (jobSchedule) activeFilters.push({ label: 'Schedule · ' + scheduleFilter.selectedOptions[0].textContent,
      remove: () => { jobSchedule = ''; render(); focusJobSearch(); } });
    if (query) activeFilters.push({ label: 'Search · ' + jobQuery.trim(),
      remove: () => { jobQuery = ''; render(); focusJobSearch(); } });
    filterPanel.setCount(activeFilters.length);
    const chips = make('div');
    renderFilterChips(chips, activeFilters, { clear: resetJobFilters });
    const count = make('p', filterResultText(visible.length, candidates.length, 'job'));
    count.className = 'research-filter-count';
    count.setAttribute('role', 'status');
    queue.append(chips, count);
    const visibleReviewable = visible.filter(job => reviewable.has(job.id));
    const bulkActions = make('div');
    bulkActions.className = 'research-job-multi';
    const selectVisible = field('checkbox');
    const selectedLabel = label('Select all visible jobs with findings', selectVisible);
    selectedLabel.hidden = !visibleReviewable.length;
    const reviewSelected = button('Review selected jobs', () => {
      if (ownerGeneration !== generation) throw new Error('The investigation changed. Reopen Jobs.');
      reviewJobGroup = current().filter(job => selectedJobs.has(job.id) && pendingCaptureCount(job)).map(job => job.id);
      reviewCombined = true;
      openReview('');
    }, true);
    const clear = button('Clear selection', () => {
      selectedJobs.clear();
      syncJobSelection();
      if (selectedLabel.hidden) body.querySelector('.watson-job-filters [aria-pressed="true"]')?.focus();
      else selectVisible.focus();
    });
    bulkActions.append(selectedLabel, reviewSelected, clear);
    queue.append(bulkActions);
    const checkboxes = new Map();
    function syncJobSelection() {
      for (const [id, control] of checkboxes) control.checked = selectedJobs.has(id);
      const visibleSelected = visibleReviewable.filter(job => selectedJobs.has(job.id)).length;
      selectVisible.checked = visibleReviewable.length > 0 && visibleSelected === visibleReviewable.length;
      selectVisible.indeterminate = visibleSelected > 0 && !selectVisible.checked;
      reviewSelected.hidden = clear.hidden = !selectedJobs.size;
      reviewSelected.textContent = selectedJobs.size === 1 ? 'Review 1 selected job' : 'Review ' + selectedJobs.size + ' selected jobs';
      bulkActions.hidden = !visibleReviewable.length && !selectedJobs.size;
    }
    selectVisible.onchange = () => {
      for (const job of visibleReviewable) {
        if (selectVisible.checked) selectedJobs.add(job.id);
        else selectedJobs.delete(job.id);
      }
      syncJobSelection();
    };
    syncJobSelection();
    if (!visible.length) {
      queue.append(make('p', 'No jobs in this view.'));
      if (activeFilters.length) queue.append(button('Clear filters', resetJobFilters));
      if (!currentJobHidden) return;
    }

    const list = make('div');
    list.className = 'gumshoe-job-list';
    for (const job of visible) {
      const row = make('article');
      row.className = 'research-queue-row';
      row.classList.toggle('is-selected', selectedId === job.id);
      const last = job.runs[0];
      const count = pendingCaptureCount(job);
      const name = make('div');
      const selectJob = button(job.title, () => { selectedId = job.id; render(); body.querySelector('.is-selected .watson-job-name button')?.focus(); });
      selectJob.setAttribute('aria-current', String(selectedId === job.id));
      name.className = 'watson-job-name';
      name.append(selectJob, make('small', taskNames[job.task]));
      if (reviewable.has(job.id)) {
        const check = field('checkbox');
        check.className = 'research-job-checkbox';
        check.setAttribute('aria-label', 'Select ' + job.title + ' for review');
        check.checked = selectedJobs.has(job.id);
        check.onchange = () => {
          if (check.checked) selectedJobs.add(job.id);
          else selectedJobs.delete(job.id);
          syncJobSelection();
        };
        checkboxes.set(job.id, check);
        name.prepend(check);
      }
      const outcome = make('div');
      outcome.className = 'watson-job-outcome';
      outcome.dataset.attention = String(needsAttention(job));
      outcome.append(make('strong', job.startedAt ? 'Running' : last ? past[last.status] : 'Has not run'));
      if (last && !job.startedAt) outcome.append(make('small', dateLabel(last.at)));
      const schedule = make('div');
      schedule.className = 'watson-job-schedule';
      schedule.append(make('strong', job.archived ? 'Archived' : job.schedule.kind === 'manual' ? 'On demand' : job.paused ? 'Paused' : 'Next run'));
      if (!job.archived && !job.paused && job.schedule.kind !== 'manual' && job.nextRunAt) schedule.append(make('small', dateLabel(job.nextRunAt)));
      const actions = make('div');
      actions.className = 'watson-job-actions';
      const runButton = iconButton(job.startedAt ? 'Running…' : 'Run now', 'play', () => run(job, true));
      runButton.disabled = Boolean(active) || !canRun(job);
      if (!canRun(job)) runButton.title = 'Enable Watson in Settings to run analysis.';
      if (jobs.length > 1) runButton.setAttribute('aria-label', (job.startedAt ? 'Running · ' : 'Run now · ') + job.title);
      const reviewButton = iconButton(count ? 'Review ' + count : 'Review findings', 'checklist', () => { selectedId = job.id; review(job); });
      if (count) reviewButton.classList.add('primary');
      reviewButton.disabled = !count;
      actions.append(reviewButton);
      if (!job.archived) {
        actions.append(runButton);
        if (job.schedule.kind !== 'manual') {
          const toggle = iconButton(job.paused ? 'Resume' : 'Pause', job.paused ? 'play' : 'pause', () => {
            toggleSchedule(job);
            (body.querySelector('.is-selected .watson-job-name button') || body.querySelector('.watson-job-filters [aria-pressed="true"]'))?.focus();
          });
          toggle.setAttribute('aria-label', (job.paused ? 'Resume schedule for ' : 'Pause schedule for ') + job.title);
          actions.append(toggle);
          if (!job.paused && canScheduleInBrowser()) {
            const enabled = approvedBrowserJob(job);
            if (!enabled) browserSchedules.delete(job.id);
            const allow = button(enabled ? 'Stop in this tab' : 'Allow in this tab', () => toggleBrowserSchedule(job));
            allow.setAttribute('aria-label', (enabled ? 'Stop browser schedule for ' : 'Allow browser schedule for ') + job.title);
            actions.append(allow);
          }
        }
      }
      if (job.archived) actions.append(jobMenu(job, ownerGeneration));
      row.append(name, outcome, schedule, actions);
      list.append(row);
    }
    queue.append(list);
    list.scrollTop = scroll;
    const job = selected();
    const detail = make('section'); detail.className = 'gumshoe-job-detail research-detail';
    detail.append(make('h3', job.title), ...(job.goal.trim().toLowerCase() === job.title.trim().toLowerCase() || !job.goal.trim() ? [] : [make('p', job.goal)]), ...(job.schedule.kind === 'interval' ? [make('p', 'Every ' + job.schedule.every + ' ' + (job.schedule.every === 1 ? job.schedule.unit.slice(0, -1) : job.schedule.unit))] : []));
    if (job.lead) detail.append(make('p', leadScope(job.lead)));
    if (currentJobHidden) detail.append(make('p', 'This job is outside the current filters.'));
    if (!job.archived) {
      const detailActions = make('div');
      detailActions.className = 'research-job-detail-actions';
      const archive = iconButton('Archive job', 'archive', () => changeArchive(job.id, true, ownerGeneration));
      archive.disabled = Boolean(job.startedAt || active?.jobId === job.id);
      detailActions.append(button('Edit job', () => job.lead ? researchLead(job.lead) : editor(job)), archive);
      const running = active;
      if (job.lead && running?.jobId === job.id) {
        const stop = button('Stop research', () => {
          if (active !== running || running.cancelled) return;
          running.stopReason = 'Stopped by investigator.';
          running.cancelled = true;
          stop.disabled = true;
          void desktop.cancelGumshoeJob().catch(() => {});
        });
        stop.disabled = Boolean(running.cancelled);
        detailActions.append(stop);
      }
      detail.append(detailActions);
    }
    if (!job.archived && !canRun(job)) detail.append(make('p', 'Enable Watson in Settings to run this analysis job.'));
    if (!job.archived && job.provider && job.task !== 'capture' && job.output.some(kind => kind !== 'capture') && job.captures.length) {
      const reanalyze = button('Check sources and reanalyze', () => run(job, true, true));
      reanalyze.disabled = Boolean(active) || !canRun(job);
      detail.append(reanalyze, make('p', 'Check sources again and send their text to the saved model even when it is unchanged.'));
    }
    if (job.startedAt) {
      const live = make('ol');
      live.className = 'gumshoe-job-log';
      live.setAttribute('data-live-run-log', '');
      live.append(...(job.liveLog || []).map(logLine));
      detail.append(make('h4', 'Current run · Running'), live);
    }
    const history = make('details');
    history.className = 'watson-run-history';
    const olderRuns = job.runs.slice(1);
    history.append(make('summary', 'Earlier runs (' + olderRuns.length + ')'));
    function runContent(entry) {
      const content = make('div');
      content.className = 'watson-run-content';
      content.append(make('p', entry.summary));
      if (entry.researchScope) content.append(make('p', entry.researchScope));
      if (entry.search) {
        const { search } = entry;
        const stats = make('dl');
        stats.className = 'watson-run-stats';
        for (const [label, value] of [
          ['Matches', search.matches], ['New captures', search.newLinks], ['Updated', search.updated],
          ['Unchanged', search.unchanged], ['Capture failures', search.failed],
        ]) {
          const metric = make('div');
          metric.append(make('dt', label), make('dd', String(value)));
          stats.append(metric);
        }
        content.append(stats);
        const note = [search.searchFailed ? 'Search failed' : !search.matches ? 'No search matches' : '',
          search.limitReached ? 'Result limit reached' : '',
          search.retryURLs.length ? search.retryURLs.length + ' queued to retry' : ''].filter(Boolean).join(' · ');
        if (note) content.append(make('p', note));
      }
      if (entry.errors?.length) {
        const failures = make('details');
        failures.append(make('summary', 'Issues (' + entry.errors.length + ')'));
        const items = make('ul');
        for (const failure of entry.errors) items.append(make('li', failure.resource + ' · ' + failure.message));
        failures.append(items);
        content.append(failures);
      }
      if (entry.qualifications) {
        const { qualified, skipped, items } = entry.qualifications;
        const decisions = make('details');
        decisions.append(make('summary', 'Source qualifications · ' + qualified + ' qualified · ' + skipped + ' skipped'));
        const list = make('ul');
        for (const item of items) list.append(make('li', (item.outcome === 'qualified' ? 'Qualified' : 'Skipped') + ' · ' + item.resource + ' · ' + item.reason));
        decisions.append(list);
        content.append(decisions);
      }
      if (entry.log?.length) {
        const trace = make('details');
        trace.append(make('summary', 'Activity log'));
        const log = make('ol');
        log.className = 'gumshoe-job-log';
        log.append(...entry.log.map(logLine));
        trace.append(log);
        content.append(trace);
      }
      return content;
    }
    const latestRun = job.runs[0];
    if (latestRun) {
      const latest = make('section');
      latest.className = 'watson-latest-run';
      latest.append(make('h4', 'Latest run'), make('p', past[latestRun.status] + ' · ' + dateLabel(latestRun.at)), runContent(latestRun));
      const reviewCount = job.captures.filter(capture => capturePending(job, capture) &&
        latestRun.reviewItems?.some(item => item.key === capture.key && capture.versions.some(version => matchesVersion(version, item)))).length;
      if (reviewCount) latest.append(button('Review latest run (' + reviewCount + ')', () => review(job, latestRun.at), true));
      detail.append(latest);
    }
    for (const entry of olderRuns) {
      const run = make('details');
      run.append(make('summary', past[entry.status] + ' · ' + dateLabel(entry.at)), runContent(entry));
      if (entry.reviewItems?.length) run.append(button('Review this run', () => review(job, entry.at)));
      history.append(run);
    }
    if (olderRuns.length) detail.append(history);
    split.append(detail);

  }

  function showList() { view = 'list'; activeEditor++; render(); }
  function syncTabs() {
    if (view !== 'review') clearReviewNotice();
    if (view !== 'review') refreshReview.hidden = true;
    const count = current().reduce((total, job) => total + pendingCaptureCount(job), 0);
    for (const control of tabs.children) {
      const section = control.dataset.researchSection;
      const selected = view === 'edit' ? 'jobs' : view === 'list' ? 'jobs' : view;
      if (section === selected) control.setAttribute('aria-current', 'page');
      else control.removeAttribute('aria-current');
      if (section === 'review') control.textContent = count ? 'Review (' + count + ')' : 'Review';
    }
  }
  function showSearch() {
    if (searchForm) {
      view = 'search';
      syncTabs();
      heading.textContent = 'Search the web';
      status.textContent = '';
      if (!searchForm.isConnected) body.replaceChildren(searchForm);
      return;
    }
    void editor(null, { task: 'web', output: ['capture'] }).catch(error => { status.textContent = error.message; });
  }
  function researchLead(origin) {
    const project=getProject();
    const caseKey=getCaseKey();
    const saved=(project.gumshoeJobs?.savedLeads || []).filter(item=>item.kind===origin.kind&&item.originId===origin.originId);
    if(origin.id&&!saved.some(item=>item.id===origin.id))saved.unshift(origin);
    else if(origin.id)saved.sort((a,b)=>Number(b.id===origin.id)-Number(a.id===origin.id));
    const getSchedule = id => current().find(item => !item.archived && item.lead?.id === id && item.schedule.kind === 'interval')?.schedule;
    openSavedResearch({origin,saved,getSchedule,onAction(action,lead,schedule){
      if(getProject()!==project||getCaseKey()!==caseKey||!isAvailable())throw Error('The investigation changed.');
      if(action!=='save'&&active)throw Error('Wait for the current Research job to finish.');
      const interval=action==='schedule';
      const input=leadJobInput(lead,interval?schedule:{kind:'manual'});
      const job=action==='save'?null:newJob(input);
      const previous=job&&current().find(item=>!item.archived&&item.lead?.id===lead.id&&
        (interval ? item.schedule.kind!=='manual' : item.schedule.kind==='manual'&&leadScope(item.lead)===leadScope(lead)));
      const state=project.gumshoeJobs;
      if(action!=='run'&&(state?.savedLeads?.length||0)>=100&&!state.savedLeads.some(item=>item.id===lead.id))
        throw Error('This investigation has reached its saved research limit.');
      if(job&&!previous&&current().length>=100)throw Error('This investigation has reached its Research job limit.');
      edit(p=>{
        const collection=jobsState(p);
        if(action!=='run'){
          collection.savedLeads??=[];
          const index=collection.savedLeads.findIndex(item=>item.id===lead.id);
          if(index<0)collection.savedLeads.push(lead);
          else collection.savedLeads[index]=lead;
        }
        if(previous&&interval){
          const scheduled = collection.jobs.find(item => item.id === previous.id);
          Object.assign(scheduled,{lead:job.lead,task:job.task,resources:job.resources,discovery:job.discovery,
            title:job.title,schedule:job.schedule,nextRunAt:scheduled.paused?null:job.nextRunAt});
        }else if(job&&!previous)collection.jobs.push(job);
      });
      if(!job)return;
      if(previous&&interval)revokeBrowserSchedule(previous.id);
      selectedId=(previous||job).id;
      openSection('jobs');
      if(action==='run')void run(previous||job,true);
      else if(desktop.web)status.textContent='Schedule saved. Select Allow in this tab to enable scheduled runs here.';
    }});
  }
  function openSection(section) {
    showWorkspace();
    if (!isVisible()) return;
    if (section === 'search') showSearch();
    else if (section === 'review') showReview();
    else showList();
  }
  for (const section of ['search', 'jobs', 'review']) {
    const control = button(section[0].toUpperCase() + section.slice(1), () => openSection(section));
    control.dataset.researchSection = section;
    control.setAttribute('aria-label', control.textContent);
    tabs.append(control);
  }
  document.addEventListener('research-providers-changed', () => {
    refreshSearchConnections?.().catch(error => { status.textContent = error.message; });
    if (view === 'edit') refreshEditorConnections?.().catch(error => { status.textContent = error.message; });
  });
  document.addEventListener('watson-models-changed', () => {
    refreshSearchConnections?.().catch(error => { status.textContent = error.message; });
    if (view === 'edit') refreshEditorConnections?.().catch(error => { status.textContent = error.message; });
  });
  function onWorkspaceRender() {
    if (isVisible() && !body.childElementCount) showList();
  }
  function onWatsonPreferenceChanged() {
    if (!isWatsonEnabled() && active?.usesModel) {
      active.cancelled = true;
      desktop.cancelGumshoeJob().catch(() => {});
    }
    refreshSearchConnections?.().catch(error => { status.textContent = error.message; });
    if (!isVisible()) return;
    if (view === 'review') showReview();
    else if (view === 'edit') refreshEditorConnections?.().catch(error => { status.textContent = error.message; });
    else refresh();
  }
  function open(preset) {
    showWorkspace();
    if (!isVisible()) return;
    if (preset) void editor(null, preset).catch(error => { status.textContent = error.message; });
    else showList();
  }
  function openAlert(ids) {
    const job = current().find(item => ids.includes(item.id) && !item.archived && needsAttention(item));
    if (!job) return;
    showWorkspace();
    if (!isVisible()) return;
    jobFilter = 'attention';
    jobQuery = jobTask = jobSchedule = '';
    selectedId = job.id;
    showList();
    const row = body.querySelector('.research-queue-row.is-selected');
    row?.scrollIntoView({block:'nearest'});
    row?.querySelector('.watson-job-name button')?.focus({preventScroll:true});
  }
  function watchYouTube(source) {
    const url = youtubeWatchURL(source.url);
    if (!url) return;
    const existing = current().find(job => job.resources.some(item => item.capture === 'transcript' && youtubeWatchURL(item.value) === url));
    if (existing) { jobFilter = existing.archived ? 'archived' : 'all'; selectedId = existing.id; open(); return; }
    open({ title: ('Watch transcript · ' + source.title).slice(0, 180), task: 'capture', output: ['capture'],
      goal: 'Capture the video transcript when captions become available and watch for changes.',
      schedule: { kind: 'interval', every: 1, unit: 'hours' },
      resources: [{ kind: 'url', title: source.title, value: url, capture: 'transcript' }] });
  }
  function reset() {
    clearReviewNotice();
    generation++;
    browserSchedules.clear();
    for (const token of contextRequests.values()) desktop.cancelSourceCapture(token).catch(() => {});
    contextRequests.clear();
    selectedId = null;
    jobFilter = 'all';
    jobQuery = jobTask = jobSchedule = '';
    selectedJobs.clear();
    if (active) desktop.cancelGumshoeJob().catch(() => {});
    active = null;
    view = 'list';
    activeEditor++;
    searchForm = refreshSearchConnections = refreshEditorConnections = null;
    reviewJobId = reviewRun = reviewQuery = '';
    reviewJobGroup = [];
    reviewCombined = false;
    reviewSelection = reviewVersion = reviewFindingId = null;
    body.replaceChildren();
    if (!desktop.web && getProject().gumshoeJobs?.jobs.some(job => job.startedAt)) change(project => recoverJobs(project));
  }
  setInterval(() => {
    if (active || !isAvailable() || (desktop.web && !canScheduleInBrowser())) return;
    for (const job of current()) {
      if (browserSchedules.has(job.id) && (job.archived || job.paused || !approvedBrowserJob(job))) {
        revokeBrowserSchedule(job.id);
        refresh();
      }
    }
    const permitted = job => canRun(job) && (!desktop.web || approvedBrowserJob(job));
    const interrupted = desktop.web && current().find(job => job.startedAt && permitted(job));
    const next = interrupted || dueJobs(getProject()).find(permitted);
    if (next) void run(next);
  }, 15000);
  window.addEventListener('pagehide', () => { browserSchedules.clear(); });
  dialog.querySelector('[data-close-jobs]').onclick = leaveWorkspace;
  return { open, openSection, openAlert, researchLead, onWorkspaceRender, onWatsonPreferenceChanged, watchYouTube, reset };
}
