import {publicLink} from './gumshoe-context.mjs';

async function decodeThumbnail(fallback) {
  if (!fallback) return;
  let bitmap;
  try {
    bitmap = await createImageBitmap(new Blob([fallback.bytes],{type:fallback.mime}));
    const scale = Math.min(1,320/Math.max(bitmap.width,bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(bitmap.width*scale));
    canvas.height = Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    for (const quality of [.8,.65,.5,.35]) {
      const data = canvas.toDataURL('image/jpeg',quality);
      if (data.startsWith('data:image/jpeg;base64,') && data.length<=43000) return data;
    }
  } catch { /* Keep the text capture when Chromium cannot decode the image. */ }
  finally { bitmap?.close(); }
}

export function mountSourceCapture({host, getProject, desktop, save, onChange}) {
  const canCapture = !desktop.web || desktop.webParity;
  const runs = new Map(), mounted = new Map();
  let pending = Promise.resolve(), lastRequest = 0, opened, batch = [];
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', 'Source capture');
  dialog.addEventListener('close', () => { opened = undefined; });
  host.append(dialog);
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (label, action) => {
    const node = make('button', label);
    node.type = 'button';
    node.onclick = event => { event.stopPropagation(); action(); };
    return node;
  };
  const status = { queued:'Queued', fetching:'Fetching', extracting:'Extracting text', ready:'Ready', failed:'Couldn’t fetch', stopped:'Stopped', skipped:'Already saved' };
  function summary(run) {
    const count = state => run.pages.filter(page => page.state === state).length;
    const counts = [count('ready') + ' ready', count('failed') + ' failed'];
    if (count('fetching') || count('extracting')) counts.push('1 active');
    return counts.join(' · ');
  }
  if (canCapture) desktop.onSourceCaptureProgress(({token}) => {
    for (const run of runs.values()) if (!run.stopped && run.token === token) {
      const page = run.pages.find(item => item.state === 'fetching');
      if (page) page.state = 'extracting';
      update(run.id);
    }
  });
  function update(id) {
    mounted.get(id)?.();
    onChange();
    if (opened === id) renderDialog();
  }
  function stop(run) {
    run.stopped = true;
    if (run.token) void desktop.cancelSourceCapture(run.token).catch(() => {});
    for (const page of run.pages) if (['queued','fetching','extracting'].includes(page.state)) page.state = 'stopped';
    run.state = 'stopped';
    update(run.id);
  }
  function canFetch(source) {
    return canCapture && source.kind === 'url' && !source.privateNoteId && Boolean(publicLink(source.url))
      && !runs.get(source.id)?.busy;
  }
  function start(source, crawl, retry) {
    if (!canCapture || runs.get(source.id)?.busy) return;
    const url = publicLink(source.url);
    if (!url) return;
    const run = retry || {id:source.id, caseId:getProject().id, url, crawl, pages:[{url, state:'queued', root:true}]};
    run.state = 'queued';
    run.busy = true;
    run.stopped = false;
    runs.set(source.id, run);
    update(source.id);
    pending = pending.then(async () => {
      for (const page of run.pages) {
        if (run.stopped || runs.get(run.id) !== run) break;
        if (page.state !== 'queued') continue;
        await new Promise(resolve => setTimeout(resolve, Math.max(0, 1100 - (Date.now() - lastRequest))));
        if (run.stopped || runs.get(run.id) !== run) break;
        run.state = page.state = 'fetching';
        run.token = crypto.randomUUID();
        lastRequest = Date.now();
        update(run.id);
        try {
          const {links, thumbnailFallback, ...capture} = await desktop.captureSourcePage({token:run.token,url:page.url,discover:Boolean(page.root && crawl),
            origin:crawl && !page.root ? new URL(run.pages[0].capture.url).origin : undefined});
          if (thumbnailFallback && !capture.thumbnail) capture.thumbnail = await decodeThumbnail(thumbnailFallback);
          if (run.stopped || runs.get(run.id) !== run) break;
          page.capture = {...capture, requestedUrl:page.root ? run.url : capture.url};
          page.state = capture.text ? 'ready' : 'failed';
          if (!capture.text) page.error = 'No readable text was found.';
          if (page.root && capture.text) save(run, [page]);
          if (page.root && crawl) {
            const known = new Set(getProject().sources.filter(item => item.webCaptures?.length).map(item => publicLink(item.url)));
            for (const href of links) if (!run.pages.some(item => item.url === href)) {
              run.pages.push({url:href, state:known.has(href) ? 'skipped' : 'queued'});
            }
          }
        } catch (error) {
          if (run.stopped) break;
          page.state = 'failed';
          page.error = error.message.replace(/^Error invoking remote method '[^']+': Error: /,'');
        } finally {
          run.token = null;
          lastRequest = Date.now();
        }
        update(run.id);
      }
      run.busy = false;
      if (!run.stopped) run.state = run.pages.some(page => page.state === 'ready') ? 'ready' : 'failed';
      if (runs.get(run.id) === run) update(run.id);
    });
    return run;
  }
  function retryUnfinished(source, run) {
    for (const page of run.pages) if (['failed','stopped'].includes(page.state)) page.state = 'queued';
    start(source, run.crawl, run);
  }
  function preview(capture) {
    const details = make('details');
    details.append(make('summary', 'Preview captured text'), make('p', new Date(capture.capturedAt).toLocaleString()), make('p', capture.text));
    return details;
  }
  function renderDialog() {
    const source = getProject().sources.find(item => item.id === opened);
    if (!source) { if (dialog.open) dialog.close(); return; }
    const run = runs.get(opened);
    const heading = make('h2', source.title);
    const controls = make('div', '', 'source-capture-actions');
    controls.append(button('Close', () => dialog.close()));
    if (run?.busy && !run.stopped) controls.prepend(button('Stop', () => stop(run)));
    if (run && !run.busy && run.pages.some(page => ['failed','stopped'].includes(page.state))) {
      controls.prepend(button('Retry unfinished pages', () => retryUnfinished(source, run)));
    }
    const previous = [...dialog.querySelectorAll('details')].map(details => details.open);
    const focusLabel = dialog.contains(document.activeElement) && document.activeElement.textContent;
    dialog.replaceChildren(heading, controls);
    if (run) {
      const progress = make('p', summary(run));
      progress.setAttribute('role','status');
      dialog.append(progress);
    }
    const latest = source.webCaptures?.at(-1);
    if (latest) dialog.append(preview(latest));
    if (source.webCaptures?.length > 1) {
      const older = make('details');
      older.append(make('summary', 'Earlier captures'));
      for (const capture of source.webCaptures.slice(0,-1).reverse()) {
        const version = preview(capture);
        version.querySelector('summary').textContent = new Date(capture.capturedAt).toLocaleString();
        older.append(version);
      }
      dialog.append(older);
    }
    if (!run) return;
    const list = make('ul', '', 'source-crawl-pages');
    const choices = [];
    for (const page of run.pages) {
      const row = make('li');
      const label = make('label', page.capture?.title || page.url);
      if (!page.root && page.state === 'ready' && !page.saved) {
        const input = make('input');
        input.type = 'checkbox';
        input.checked = Boolean(page.selected);
        input.onchange = () => { page.selected = input.checked; apply.disabled = !choices.some(item => item.selected); };
        choices.push(page);
        label.prepend(input);
      }
      const url = make('small', page.url);
      const state = make('span', (page.saved ? 'Saved' : status[page.state]) + (page.error && page.state==='failed' ? ' · '+page.error : ''));
      state.dataset.captureState = page.state;
      row.append(label, url, state);
      if (!page.root && page.capture?.text) row.append(preview(page.capture));
      list.append(row);
    }
    const apply = button('Save selected pages', () => {
      try {
        const selected = choices.filter(page => page.selected);
        save(run, selected);
        for (const page of selected) page.saved = true;
        update(run.id);
      } catch (error) { dialog.append(make('p', error.message)); }
    });
    apply.disabled = !choices.some(page => page.selected);
    dialog.append(list);
    if (choices.length) dialog.append(apply);
    [...dialog.querySelectorAll('details')].forEach((details, index) => { details.open = previous[index] || false; });
    if (focusLabel) [...dialog.querySelectorAll('button')].find(node => node.textContent === focusLabel)?.focus({preventScroll:true});
  }
  function show(id) {
    opened = id;
    renderDialog();
    if (!dialog.open) dialog.showModal();
  }
  return {
    beginPaint() { mounted.clear(); },
    fetchAll(sources) {
      if (batch.some(run => run.busy)) return;
      batch = sources.filter(canFetch).map(source => start(source, false)).filter(Boolean);
      onChange();
    },
    batchProgress() {
      if (!batch.length) return null;
      const remaining = batch.filter(run => run.busy).length;
      return {remaining,total:batch.length,failed:batch.filter(run => run.state === 'failed').length,
        stopped:batch.filter(run => run.state === 'stopped').length};
    },
    canFetch,
    actions(source) {
      if (source.kind !== 'url' || !publicLink(source.url)) return [];
      const actions = [];
      if (canCapture) actions.push([source.webCaptures?.length ? 'Refresh capture' : 'Fetch page', () => start(source,false)]);
      if (source.webCaptures?.length || runs.has(source.id)) actions.push(['View capture', () => show(source.id)]);
      return actions;
    },
    mount(source, body) {
      if (source.kind !== 'url' || !publicLink(source.url)) return;
      const holder = make('div', '', 'source-capture-status');
      body.append(holder);
      const paint = () => {
        const run = runs.get(source.id), capture = source.webCaptures?.at(-1);
        holder.replaceChildren();
        if (!run && !capture) return;
        const active = run?.state === 'fetching';
        const text = run ? (active ? (run.crawl ? 'Crawling' : run.pages[0].state === 'extracting' ? 'Extracting text' : 'Fetching') : run.state === 'ready' && run.crawl ? 'Finished' : status[run.state]) : 'Ready';
        const badge = make('span', text, 'source-capture-badge');
        badge.dataset.captureState = active ? 'fetching' : run?.state || 'ready';
        holder.append(badge);
        if (capture) {
          const format = new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'medium'});
          const time = make('time', 'Last fetched ' + format.format(new Date(capture.capturedAt)));
          time.dateTime = capture.capturedAt;
          holder.append(time);
          if (!capture.thumbnail) holder.append(make('small', 'No preview image'));
        }
        if (run?.crawl) holder.append(make('small', summary(run)));
        holder.append(button(run?.busy && !run.stopped ? 'View progress' : run?.crawl ? 'Review pages' : 'View capture', () => show(source.id)));
        if (run?.busy && !run.stopped) holder.append(button('Stop', () => stop(run)));
        if (run && !run.busy && run.pages.some(page => ['failed','stopped'].includes(page.state))) {
          holder.append(button('Retry unfinished', () => retryUnfinished(source, run)));
        }
      };
      mounted.set(source.id, paint);
      paint();
    },
    reset() {
      for (const run of runs.values()) if (run.busy) stop(run);
      runs.clear();
      batch = [];
      mounted.clear();
      if (dialog.open) dialog.close();
    },
  };
}
