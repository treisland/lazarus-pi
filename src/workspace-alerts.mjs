import {playDeskEvent} from './desk-audio.mjs';
import {icon} from './icons.mjs';

const failedJob = status => ['failed','partial','interrupted'].includes(status);

export function collectWorkspaceAlerts(project, {jobs, watches, monitors}) {
  const groups = new Map();
  for (const job of jobs ? project.gumshoeJobs?.jobs ?? [] : []) {
    const latest = job.runs[0];
    if (job.archived || job.paused || !failedJob(latest?.status)) continue;
    const connection = latest.errors?.some(error => /saved model connection|provider connection|provider (?:is )?(?:unavailable|not configured)/i.test(error.message));
    const key = connection && job.provider ? 'job-provider:' + job.provider : 'job:' + job.id;
    if (!groups.has(key)) groups.set(key, {key, kind:'job', ids:[], title:job.title, connection, detail:'Watson Jobs', reason:latest.status});
    groups.get(key).ids.push(job.id);
  }
  for (const group of groups.values()) {
    group.title = group.connection
      ? (group.ids.length === 1 ? group.title + ' needs a connection' : group.ids.length + ' Watson jobs need a connection')
      : group.title + ({interrupted:' was interrupted',failed:' failed',partial:' only partially completed'}[group.reason]);
  }
  for (const watch of watches ? project.research?.watches ?? [] : []) {
    if (watch.paused || !watch.failures) continue;
    const key = 'watch:' + watch.id;
    groups.set(key, {key, kind:'watch', ids:[watch.id], title:watch.title + (watch.lastStatus?.startsWith('Partial check:') ? ' was only partially checked' : ' check failed'), detail:'Research alerts'});
  }
  for (const monitor of monitors ? project.webResearch?.monitors ?? [] : []) {
    if (!monitor.lastError) continue;
    const key = 'monitor:' + monitor.id;
    groups.set(key, {key, kind:'monitor', ids:[monitor.id], title:monitor.title + ' check failed', detail:'Research monitors'});
  }
  return groups;
}

const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};

export function mountWorkspaceAlerts({getProject,getCaseKey,isAvailable,capabilities,openAlert,openWatsonSettings}) {
  const bell = document.querySelector('#workspace-alerts-button');
  const panel = document.querySelector('#workspace-alerts');
  const list = panel.querySelector('ul');
  const heading = panel.querySelector('h2');
  const badge = bell.querySelector('span');
  const storagePrefix = 'lazarus-workspace-alerts:';
  bell.insertAdjacentHTML('afterbegin', icon('bell'));
  bell.title = 'Needs attention';
  let caseKey, previous = new Map(), dismissed = new Set(), signature, returnFocus;

  const save = () => {
    try { localStorage.setItem(storagePrefix + caseKey, JSON.stringify([...dismissed])); }
    catch { /* Dismissal remains active in this window. */ }
  };

  function action(text, callback) {
    const button = el('button', text);
    button.type = 'button';
    button.onclick = callback;
    return button;
  }

  function render(groups) {
    const visible = [...groups.values()].filter(group => !dismissed.has(group.key));
    const count = visible.length;
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = !count;
    const label = count ? (count === 1 ? '1 alert needs attention' : count + ' alerts need attention') : 'none need attention';
    bell.setAttribute('aria-label', 'Show alerts, ' + label);
    if (!panel.matches(':popover-open')) return;
    const nextSignature = JSON.stringify(visible);
    if (signature === nextSignature) return;
    signature = nextSignature;
    const active = document.activeElement;
    const focus = active?.closest('li')?.dataset.alertKey;
    const actionIndex = focus ? [...active.closest('li').querySelectorAll('button')].indexOf(active) : -1;
    list.replaceChildren();
    if (!count) list.append(el('li', 'Nothing needs attention.'));
    for (const group of visible) {
      const row = el('li');
      row.dataset.alertKey = group.key;
      const text = el('div');
      text.append(el('strong', group.title), el('small', group.detail));
      const controls = el('div');
      controls.className = 'workspace-alert-actions';
      controls.append(action(group.kind === 'job' ? 'Open jobs' : 'Open ' + group.kind, () => {
        panel.hidePopover();
        openAlert(group);
      }));
      if (group.connection) controls.append(action('Open Watson settings', () => {
        panel.hidePopover();
        openWatsonSettings();
      }));
      const dismiss = action('Dismiss', () => {
        dismissed.add(group.key);
        save();
        render(groups);
      });
      dismiss.setAttribute('aria-label', 'Dismiss ' + group.title);
      controls.append(dismiss);
      row.append(text, controls);
      list.append(row);
    }
    if (focus) {
      const replacement = [...list.children].find(row => row.dataset.alertKey === focus);
      (replacement?.querySelectorAll('button')[actionIndex] || list.querySelector('button') || heading).focus();
    }
  }

  function update() {
    bell.hidden = !isAvailable();
    if (bell.hidden) {
      if (panel.matches(':popover-open')) panel.hidePopover();
      caseKey = undefined;
      return;
    }
    const key = getCaseKey();
    const groups = collectWorkspaceAlerts(getProject(), capabilities());
    if (caseKey !== key) {
      caseKey = key;
      previous = groups;
      signature = undefined;
      try {
        const stored = JSON.parse(localStorage.getItem(storagePrefix + caseKey) ?? '[]');
        dismissed = new Set(Array.isArray(stored) ? stored : []);
      } catch { dismissed = new Set(); }
    } else if ([...groups.keys()].some(id => !previous.has(id) && !dismissed.has(id))) {
      playDeskEvent('alert.actionable.shown');
    }
    let pruned = false;
    for (const id of dismissed) {
      if (!groups.has(id)) pruned = dismissed.delete(id) || pruned;
    }
    if (pruned) save();
    previous = groups;
    render(groups);
  }

  function position() {
    if (!panel.matches(':popover-open')) return;
    const bounds = bell.getBoundingClientRect();
    const usableAnchor = bounds.width > 0;
    const width = Math.min(innerWidth - 20, 360);
    panel.style.left = Math.max(10, Math.min(usableAnchor ? bounds.right - width : innerWidth - width - 10, innerWidth - width - 10)) + 'px';
    const top = usableAnchor ? bounds.bottom + 6 : 16;
    panel.style.top = top + 'px';
    panel.style.maxHeight = Math.max(0, Math.min(460, innerHeight - top - 10)) + 'px';
  }

  function open() {
    if (!isAvailable()) return;
    returnFocus = document.activeElement;
    if (!panel.matches(':popover-open')) panel.showPopover({source:bell});
    position();
    signature = undefined;
    update();
    (list.querySelector('button') || heading).focus();
  }

  window.addEventListener('resize', position);
  bell.onclick = () => panel.matches(':popover-open') ? panel.hidePopover() : open();
  panel.addEventListener('toggle', () => bell.setAttribute('aria-expanded', String(panel.matches(':popover-open'))));
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    event.preventDefault();
    panel.hidePopover();
    (returnFocus?.getClientRects().length ? returnFocus : document.querySelector('#viewport')).focus({preventScroll:true});
  });
  function reset() {
    caseKey = undefined;
    if (panel.matches(':popover-open')) panel.hidePopover();
  }
  return {update,open,reset};
}
