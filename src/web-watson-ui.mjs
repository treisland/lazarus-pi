import {playDeskEvent} from './desk-audio.mjs';
const sourceLimit = 12;
const sourceTextLimit = 8000;
const contextLimit = 36000;
const questionLimit = 5000;

function node(tag, text, attrs = {}) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  return element;
}

function contextSnapshot(records) {
  let remaining = contextLimit, omitted = 0;
  const sources = [];
  for (const record of records) {
    const title = String(record.title ?? '').trim().slice(0, 240) || 'Untitled evidence';
    const text = String(record.text ?? '').trim();
    if (!text) continue;
    if (sources.length >= sourceLimit || remaining <= title.length) {
      omitted++;
      continue;
    }
    const excerpt = text.slice(0, Math.min(sourceTextLimit, remaining - title.length));
    sources.push({
      id: 'S' + (sources.length + 1), localId: record.id, title, text: excerpt,
      locator: typeof record.locator === 'string' ? record.locator : '',
      excerpted: excerpt.length < text.length,
      private: record.private === true, approved: false,
    });
    remaining -= title.length + excerpt.length;
  }
  return {sources, omitted};
}

export function mountWebWatson({getContext, onOpenSource, endpoint = '/api/watson/ask'}) {
  const askURL = new URL(endpoint, location.href);
  if (askURL.origin !== location.origin) throw new Error('Watson requires a same-origin server.');
  const statusURL = new URL('status', askURL);
  const stylesheet = node('link', undefined, {rel: 'stylesheet', href: new URL('./web-watson.css', import.meta.url).href});
  document.head.append(stylesheet);

  const dialog = node('dialog', undefined, {id: 'web-watson', 'aria-labelledby': 'web-watson-title'});
  const title = node('h2', 'Watson', {id: 'web-watson-title'});
  const destination = node('p', '', {role: 'status', 'data-web-watson-destination': ''});
  const form = node('form', undefined, {method: 'dialog', autocomplete: 'off'});
  const labelQuestion = node('label', 'Question');
  const question = node('textarea', undefined, {name: 'question', rows: '3', maxlength: String(questionLimit), required: '', autofocus: ''});
  labelQuestion.append(question);
  const labelToken = node('label', 'Watson access token');
  const token = node('input', undefined, {name: 'accessToken', type: 'password', autocomplete: 'off', maxlength: '256', required: ''});
  labelToken.append(token);
  const context = node('section', undefined, {'aria-labelledby': 'web-watson-context-title'});
  const contextTitle = node('h3', 'Material to send', {id: 'web-watson-context-title'});
  const contextIntro = node('p');
  const contextList = node('ul', undefined, {class: 'web-watson-context'});
  context.append(contextTitle, contextIntro, contextList);
  const toolbar = node('footer', undefined, {class: 'web-watson-actions'});
  const closeButton = node('button', 'Close Watson', {type: 'button'});
  const sendButton = node('button', 'Send to Watson', {type: 'submit', class: 'primary'});
  toolbar.append(closeButton, sendButton);
  const status = node('p', '', {role: 'status', 'data-web-watson-status': ''});
  const output = node('section', undefined, {'aria-labelledby': 'web-watson-answer-title', 'data-web-watson-answer': '', hidden: ''});
  form.append(labelQuestion, labelToken, context, toolbar, status);
  dialog.append(title, destination, form, output);
  document.body.append(dialog);

  let sources = [], omitted = 0, configuration = null, controller = null, previousFocus;

  function refreshSend() {
    const pending = Boolean(controller);
    question.disabled = pending;
    token.disabled = pending;
    for (const field of contextList.querySelectorAll('button,input')) field.disabled = pending;
    sendButton.disabled = pending || !configuration || !question.value.trim() || !token.value.trim() ||
      !sources.length || sources.some(source => source.private && !source.approved);
  }

  function renderContext() {
    contextList.replaceChildren();
    contextIntro.textContent = !sources.length
      ? 'Select evidence, a source, or a note in the case and reopen Watson to attach material.'
      : `${sources.length} ${sources.length === 1 ? 'item' : 'items'} attached. Only the question and titles and text shown here are sent.`;
    if (omitted) contextIntro.textContent += ` ${omitted} additional ${omitted === 1 ? 'item was' : 'items were'} omitted at the context limit.`;
    for (const source of sources) {
      const row = node('li', undefined, {'data-web-watson-source': source.id});
      const details = node('details', undefined, {open: ''});
      details.append(node('summary', `${source.id} · ${source.title}`), node('p', source.text, {class: 'web-watson-text'}));
      if (source.excerpted) details.append(node('small', 'Excerpt limited to the text shown.'));
      const remove = node('button', 'Remove ' + source.title, {type: 'button'});
      remove.onclick = () => {
        sources = sources.filter(item => item !== source);
        renderContext();
        (contextList.querySelector('summary') || question).focus();
      };
      row.append(details, remove);
      if (source.private) {
        const approvalLabel = node('label', 'Send private material from ' + source.title, {class: 'web-watson-approval'});
        const approval = node('input', undefined, {type: 'checkbox'});
        approval.onchange = () => { source.approved = approval.checked; refreshSend(); };
        approval.checked = source.approved;
        approvalLabel.prepend(approval);
        row.append(approvalLabel);
      }
      contextList.append(row);
    }
    refreshSend();
  }

  function renderAnswer(result, sentSources) {
    const heading = node('h3', 'Answer', {id: 'web-watson-answer-title'});
    output.replaceChildren(heading, node('p', result.answer, {class: 'web-watson-text'}));
    const references = node('ul', undefined, {class: 'web-watson-citations'});
    const cited = new Set(Array.isArray(result.citations) ? result.citations.map(item => item?.sourceId) : []);
    for (const source of sentSources.filter(item => cited.has(item.id))) {
      const row = node('li');
      const titleText = `${source.id} · ${source.title}`;
      row.append(node('strong', titleText));
      if (source.locator) row.append(node('div', source.locator));
      const excerpt = node('details');
      excerpt.append(node('summary', 'View sent material'), node('p', source.text, {class: 'web-watson-text'}));
      row.append(excerpt);
      if (onOpenSource && source.localId !== undefined) {
        const openItem = node('button', 'Open ' + source.title, {type: 'button'});
        openItem.onclick = () => { close(); onOpenSource(source.localId); };
        row.append(openItem);
      }
      references.append(row);
    }
    if (references.childElementCount) output.append(node('h4', 'Cited case material'), references);
    else output.append(node('p', 'Watson did not cite any attached material. Check the answer before relying on it.'));
    output.hidden = false;
  }

  async function discover() {
    const pending = new AbortController();
    controller = pending;
    destination.textContent = 'Checking Watson availability…';
    refreshSend();
    try {
      const response = await fetch(statusURL, {signal: AbortSignal.any([pending.signal, AbortSignal.timeout(5000)]), cache: 'no-store', redirect: 'error'});
      const settings = response.ok ? await response.json() : null;
      if (pending.signal.aborted) return;
      if (settings?.available === true && typeof settings.provider === 'string' && typeof settings.model === 'string') {
        configuration = settings;
        destination.textContent = `Destination: ${settings.provider} · ${settings.model}. The deployment sends the material you approve to this model.`;
      } else {
        destination.textContent = 'Watson is unavailable on this deployment.';
      }
    } catch {
      if (!pending.signal.aborted) destination.textContent = 'Watson is unavailable on this deployment.';
    } finally {
      if (controller === pending) { controller = null; refreshSend(); question.focus(); }
    }
  }

  question.oninput = token.oninput = refreshSend;
  form.onsubmit = async event => {
    event.preventDefault();
    if (sendButton.disabled) return;
    const pending = new AbortController();
    controller = pending;
    const sentSources = [...sources];
    const body = JSON.stringify({
      question: question.value.trim(),
      sources: sentSources.map(({id, title, text}) => ({id, title, text})),
      destination: {provider: configuration.provider, model: configuration.model},
    });
    const authorization = 'Bearer ' + token.value.trim();
    output.hidden = true;
    status.textContent = 'Waiting for Watson…';
    playDeskEvent('watson.chat.waiting');
    refreshSend();
    try {
      const deadline = AbortSignal.timeout(55000);
      const response = await fetch(askURL, {
        method: 'POST', headers: {'Content-Type': 'application/json', Authorization: authorization},
        body, signal: AbortSignal.any([pending.signal, deadline]), cache: 'no-store', redirect: 'error',
      });
      const result = await response.json();
      if (pending.signal.aborted) return;
      if (response.status === 409) {
        configuration = null;
        for (const source of sources) source.approved = false;
        renderContext();
        status.textContent = 'The Watson destination changed. Review the current destination before sending again.';
        playDeskEvent('alert.actionable.shown');
        await discover();
        return;
      }
      if (!response.ok) throw new Error(typeof result?.error === 'string' ? result.error : 'Watson could not answer.');
      if (typeof result?.answer !== 'string' || !result.answer.trim()) throw new Error('Watson returned an empty answer.');
      renderAnswer(result, sentSources);
      status.textContent = 'Watson answered.';
      playDeskEvent('watson.chat.reply.completed');
    } catch (error) {
      if (!pending.signal.aborted) {
        status.textContent = error.name === 'TimeoutError' ? 'Watson timed out. Try again.' : error instanceof SyntaxError ? 'Watson is unavailable on this deployment.' : error.message;
        playDeskEvent('alert.actionable.shown');
      }
    } finally {
      if (controller === pending) { controller = null; refreshSend(); }
    }
  };

  function reset() {
    controller?.abort();
    controller = null;
    configuration = null;
    sources = [];
    omitted = 0;
    token.value = question.value = status.textContent = '';
    output.hidden = true;
    output.replaceChildren();
    if (dialog.open) dialog.close();
    renderContext();
  }

  function close() {
    reset();
    if (previousFocus?.isConnected) previousFocus.focus();
    previousFocus = null;
  }

  closeButton.onclick = close;
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  return {
    get isOpen() { return dialog.open; },
    open() {
      if (dialog.open) return;
      previousFocus = document.activeElement;
      ({sources, omitted} = contextSnapshot(getContext()));
      renderContext();
      dialog.showModal();
      void discover();
    },
    close,
    reset,
  };
}
