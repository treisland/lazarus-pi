import {newJob, validateJobs} from './gumshoe-jobs-model.mjs';
import {validateWebResearch} from './web-research-model.mjs';

const searchKey = ({query, domain, backend, mode, freshness, limit}) => JSON.stringify([query, domain, backend, mode, freshness, limit]);
const iso = value => new Date(value).toISOString();
const encoder = new TextEncoder();

async function versionFor(description, title, at, {includeTitle = false} = {}) {
  const excerpt = description.trim();
  const text = excerpt && includeTitle ? `${title.trim()}\n\n${excerpt}` : excerpt || title.trim();
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return {hash, text, at, contentKind: excerpt ? 'excerpt' : 'headline', ...(excerpt && {searchExcerpt: excerpt})};
}

function makeJob(monitor, part) {
  const scheduled = monitor.scheduled && part === 0;
  const suffix = part ? ` (findings ${part + 1})` : '';
  const job = newJob({
    title: monitor.title.slice(0, 180 - suffix.length) + suffix, goal: monitor.search.query,
    task: 'web', discovery: {...monitor.search}, output: ['capture'], resources: [],
    schedule: scheduled ? {kind: 'interval', every: monitor.intervalMinutes, unit: 'minutes'} : {kind: 'manual'},
  });
  job.webResearchMonitorId = monitor.id;
  // The legacy browser required explicit scheduler consent in each session.
  if (scheduled) {
    job.paused = true;
    job.nextRunAt = iso(monitor.nextRunAt);
  }
  if (part === 0 && monitor.lastRunAt) {
    job.runs.push({at: iso(monitor.lastRunAt), status: monitor.lastError ? 'failed' : 'complete',
      summary: monitor.lastError || 'Imported browser monitor check'});
  }
  return job;
}

async function addFinding(job, finding) {
  const at = iso(finding.at);
  const titleOnlyChange = finding.title !== finding.previousTitle && finding.description === finding.previousDescription;
  let capture = job.captures.find(row => row.key === finding.url);
  if (!capture) {
    capture = {url: finding.url, key: finding.url, title: finding.title, reviewed: null, analyzed: null, versions: []};
    job.captures.push(capture);
    if (finding.previousTitle.trim() || finding.previousDescription.trim()) {
      const baseline = await versionFor(finding.previousDescription, finding.previousTitle.trim() || finding.title,
        iso(Date.parse(at) - 1), {includeTitle: titleOnlyChange});
      capture.versions.push(baseline);
    }
  }
  const version = await versionFor(finding.description, finding.title, at, {includeTitle: titleOnlyChange});
  if (!capture.versions.some(row => row.hash === version.hash && row.at === version.at)) capture.versions.push(version);
  capture.versions.sort((a, b) => a.at.localeCompare(b.at));
  capture.firstSeenAt = capture.versions[0].at;
  if (!capture.lastCapturedAt || at >= capture.lastCapturedAt) {
    capture.title = finding.title;
    capture.reportedDate = finding.reportedDate;
    capture.searchExcerpt = finding.description;
    capture.lastCapturedAt = at;
  }
  if (finding.state !== 'pending' && (!capture.reviewedAt || at >= capture.reviewedAt)) {
    capture.reviewed = version.hash;
    capture.reviewedAt = at;
    delete capture.reviewDecisionId;
  }
}

/** Import legacy companion Research once per row while leaving the original data readable in static mode. */
export async function migrateWebResearch(project) {
  if (!project.webResearch) return false;
  validateWebResearch(project);
  const {recentSearches, monitors, findings} = project.webResearch;
  if (!(recentSearches.length || monitors.length)) return false;

  const state = structuredClone(project.gumshoeJobs ?? {version: 1, jobs: []});
  const marker = state.webResearchMigration;
  const readIds = (values, rows) => {
    const ids = new Set(Array.isArray(values) ? values : []);
    return new Set(rows.filter(row => ids.has(row.id)).map(row => row.id));
  };
  const searched = readIds(marker?.searchIds, recentSearches);
  const migrated = readIds(marker?.findingIds, findings);
  const monitorJobs = new Map();
  for (const entry of Array.isArray(marker?.monitorJobs) ? marker.monitorJobs : []) {
    if (!Array.isArray(entry) || !Array.isArray(entry[1]) || !monitors.some(row => row.id === entry[0])) continue;
    monitorJobs.set(entry[0], [...new Set(entry[1].filter(id => typeof id === 'string'))].slice(0, 100));
  }
  const history = state.searchHistory ?? [];
  const searchKeys = new Set(history.map(searchKey));
  let changed = false;

  for (const row of recentSearches) {
    if (searched.has(row.id)) continue;
    const key = searchKey(row.search);
    if (!searchKeys.has(key)) {
      if (history.length >= 20) continue;
      searchKeys.add(key);
      history.push({...row.search, snapshot: {results: structuredClone(row.results), limitReached: row.results.length === row.search.limit}});
    }
    searched.add(row.id);
    changed = true;
  }

  for (const monitor of monitors) {
    let ids = monitorJobs.get(monitor.id);
    if (!ids) {
      if (state.jobs.length >= 100) continue;
      const job = makeJob(monitor, 0);
      state.jobs.push(job);
      monitorJobs.set(monitor.id, ids = [job.id]);
      changed = true;
    }
    const jobs = ids.map(id => state.jobs.find(job => job.id === id && job.webResearchMonitorId === monitor.id)).filter(Boolean);
    // Removing an imported Jobs entry is a deliberate choice. Leave its legacy data available in static mode.
    if (!jobs.length) continue;
    const rows = findings.filter(row => row.monitorId === monitor.id && !migrated.has(row.id)).reverse()
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    for (const finding of rows) {
      let job = jobs.find(candidate => {
        const capture = candidate.captures.find(row => row.key === finding.url);
        return capture && capture.versions.length < 12;
      });
      job ??= jobs.find(candidate => candidate.captures.length < 80 && !candidate.captures.some(row => row.key === finding.url));
      if (!job) {
        if (state.jobs.length >= 100) continue;
        job = makeJob(monitor, ids.length);
        ids.push(job.id);
        state.jobs.push(job);
        jobs.push(job);
      }
      await addFinding(job, finding);
      migrated.add(finding.id);
      changed = true;
    }
  }

  if (!changed) return false;
  if (history.length) state.searchHistory = history;
  state.webResearchMigration = {searchIds: [...searched], monitorJobs: [...monitorJobs], findingIds: [...migrated]};
  validateJobs({gumshoeJobs: state});
  project.gumshoeJobs = state;
  return true;
}
