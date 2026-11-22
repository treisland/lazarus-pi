const storageKey = 'lazarus-pi:browser-provider-settings-v1';
const providers = ['openai', 'anthropic', 'ollama', 'brave', 'firecrawl', 'elevenlabs'];
const modelProviders = ['openai', 'anthropic', 'ollama'];
const requestLimit = 24 * 1024 * 1024;
const researchOperations = ['jobs', 'search', 'capture', 'watch', 'preview', 'youtube-title', 'attachment-image'];
const tokenPattern = /^[A-Za-z0-9_-]{32,256}$/;

function normalizeConnection(input, previous = {}) {
  const provider = input?.provider;
  if (!providers.includes(provider)) throw Error('Select a connection.');
  const record = {};
  if (modelProviders.includes(provider)) {
    const model = typeof input.model === 'string' ? input.model.trim() : '';
    if (!/^[\w.:/-]{1,160}$/.test(model)) throw Error('Enter a valid model ID.');
    record.model = model;
  }
  if (provider === 'ollama') {
    const port = Number(input.port || 11434);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Enter a valid Ollama port.');
    record.port = port;
  } else {
    const key = input.key;
    if (key != null && (typeof key !== 'string' || key.length > 4096 || !/^[\x21-\x7e]+$/.test(key))) {
      throw Error('Enter a valid API key.');
    }
    if (!input.removeKey && (key || previous.key)) record.key = key || previous.key;
  }
  return record;
}

async function readReply(response, onProgress, limit = requestLimit) {
  if (!response.body) throw Error('The browser service returned an empty response.');
  const stream = response.headers.get('Content-Type')?.includes('application/x-ndjson');
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let bytes = 0, pending = '', completed = false, result;
  function packet(value) {
    if (typeof value?.error === 'string') throw Error(value.error.slice(0, 600));
    if (Object.hasOwn(value || {}, 'result')) {
      completed = true;
      result = value.result;
    }
    if (value?.progress !== undefined) onProgress?.(value.progress);
  }
  function parse(line) {
    let value;
    try { value = JSON.parse(line); }
    catch { throw Error('The browser service returned an unreadable response. Check its configuration.'); }
    packet(value);
  }
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) throw Error('The browser service response exceeds its size limit.');
      pending += decoder.decode(value, {stream: true});
      if (stream) {
        const lines = pending.split('\n');
        pending = lines.pop();
        for (const line of lines) if (line.trim()) parse(line);
      }
    }
    pending += decoder.decode();
    if (pending.trim()) parse(pending);
    if (!response.ok || !completed) throw Error('The browser service did not complete this request.');
    return result;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function createBrowserProviderClient({storage = globalThis.localStorage, session, fetcher = globalThis.fetch} = {}) {
  const accessTokens = {watson: '', research: ''};
  const tokenKey = lane => 'lazarus-pi:browser-access-v1:' + lane;
  try {
    session ??= globalThis.sessionStorage;
    for (const lane of Object.keys(accessTokens)) {
      const token = session?.getItem(tokenKey(lane));
      if (token && tokenPattern.test(token) && !Object.values(accessTokens).includes(token)) accessTokens[lane] = token;
    }
  } catch { /* Keep service access usable when browser storage is disabled. */ }
  let discovery, accessDialog;
  let jobStamp = 0, previousJobConfiguration;

  function webJobConnectionStamp() {
    const connections = readConnections();
    const current = JSON.stringify([accessTokens.watson, accessTokens.research,
      ...providers.filter(name => name !== 'elevenlabs').map(name => connections[name])]);
    if (current !== previousJobConfiguration) {
      previousJobConfiguration = current;
      jobStamp++;
    }
    return jobStamp;
  }

  function setAccessToken(lane, value) {
    if (!Object.hasOwn(accessTokens, lane)) throw Error('Select Watson or Research access.');
    const token = value.trim();
    if (token && !tokenPattern.test(token)) throw Error('Enter the access token supplied by the site operator.');
    if (token && Object.values(accessTokens).includes(token) && token !== accessTokens[lane]) {
      throw Error('Use different access tokens for Watson and Research.');
    }
    accessTokens[lane] = token;
    try {
      if (token) session?.setItem(tokenKey(lane), token);
      else session?.removeItem(tokenKey(lane));
    } catch { /* Retain the token in memory if browser storage is unavailable. */ }
  }

  function readConnections() {
    let saved;
    try { saved = JSON.parse(storage.getItem(storageKey) || '{}'); }
    catch { throw Error('Browser provider settings could not be read. Check site storage and try again.'); }
    return Object.fromEntries(providers.flatMap(provider => {
      const value = saved?.[provider];
      if (!value || typeof value !== 'object') return [];
      try { return [[provider, normalizeConnection({...value, provider})]]; }
      catch { return []; }
    }));
  }

  function gumshoeConnections() {
    return Object.fromEntries(Object.entries(readConnections()).map(([provider, {key, ...settings}]) =>
      [provider, {provider, ...settings, hasKey: Boolean(key)}]));
  }

  async function status() {
    if (discovery) return discovery;
    discovery = (async () => {
      try {
        const response = await fetcher('/api/parity/status', {
          cache: 'no-store', redirect: 'error', credentials: 'same-origin', signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) return {available: false};
        const value = await response.json();
        return value?.available === true
          ? {
             available: true, ollamaPort: value.ollamaPort,
             ...(value.audienceMedia === true && {audienceMedia: true}),
             ...(value.briefingExport === true && {briefingExport: true}),
             requiresWatsonAccessToken: value.requiresWatsonAccessToken === true,
             requiresResearchAccessToken: value.requiresResearchAccessToken === true,
           }
          : {available: false};
      } catch {
        return {available: false};
      }
    })();
    try { return await discovery; }
    finally { discovery = null; }
  }

  async function request(operation, input, {providers: selected = [], project, signal, onProgress} = {}) {
    if (!/^[a-z-]+$/.test(operation)) throw Error('Unsupported browser service operation.');
    const configured = selected.length ? readConnections() : {};
    const connections = Object.fromEntries([...new Set(selected)].filter(name => Object.hasOwn(configured, name)).map(name =>
      [name, configured[name]]));
    const research = researchOperations.includes(operation) || operation === 'test' && ['brave', 'firecrawl'].includes(input?.provider);
    const accessToken = accessTokens[research ? 'research' : 'watson'];
    const usesWatsonForJob = operation === 'jobs' && (input?.discovery?.backend === 'model' ||
      input?.task !== 'capture' && input?.output?.some(kind => kind !== 'capture'));
    const briefingExport = operation === 'briefing-export';
    const response = await fetcher('/api/parity/' + operation, {
      method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken && {Authorization: 'Bearer ' + accessToken}),
        ...(usesWatsonForJob && accessTokens.watson && {'X-Lazarus-Watson-Token': accessTokens.watson}),
      },
      body: JSON.stringify(briefingExport ? {input} : {input, connections, ...(project && {project})}),
      signal: AbortSignal.any([AbortSignal.timeout(briefingExport ? 200000 : 180000), ...(signal ? [signal] : [])]),
    });
    if (response.status === 401) {
      await response.body?.cancel().catch(() => {});
      throw Error('Check your ' + (usesWatsonForJob ? 'Watson and Research' : research ? 'Research' : 'Watson') +
        ' access token in Settings → Browser service access, then retry.');
    }
    return readReply(response, onProgress, briefingExport ? 81 * 1024 * 1024 : requestLimit);
  }

  async function prepareAudienceMedia({bytes, kind, extension, hash, start, end, signal}) {
    const token = accessTokens.research;
    const response = await fetcher('/api/parity/audience-media', {
      method: 'POST', cache: 'no-store', redirect: 'error', credentials: 'same-origin',
      headers: {'Content-Type': 'application/octet-stream', ...(token && {Authorization: 'Bearer ' + token}),
        'X-Lazarus-Media-Kind': kind, 'X-Lazarus-Media-Extension': extension, 'X-Lazarus-Media-Hash': hash,
        'X-Lazarus-Media-Start': String(start), 'X-Lazarus-Media-End': String(end)},
      body: new Blob([bytes]), signal: AbortSignal.any([AbortSignal.timeout(180000), ...(signal ? [signal] : [])]),
    });
    if (!response.ok) return readReply(response);
    const type = response.headers.get('content-type')?.split(';')[0];
    const duration = Number(response.headers.get('X-Lazarus-Media-Duration'));
    if (type !== (kind === 'audio' ? 'audio/wav' : 'video/webm') || !Number.isFinite(duration) || duration <= 0 || duration > 301)
      throw Error('The service returned an invalid audience clip.');
    const reader = response.body.getReader();
    const parts = [];
    let size = 0;
    try {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 100 * 1024 * 1024) throw Error('The prepared audience clip exceeds the browser media budget.');
        parts.push(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    return {bytes: new Uint8Array(await new Blob(parts).arrayBuffer()), type, duration};
  }

  function openAccessSettings() {
    if (!accessDialog) {
      const create = (tag, label) => {
        const node = document.createElement(tag);
        if (label) node.textContent = label;
        return node;
      };
      const dialog = create('dialog');
      dialog.id = 'browser-service-access';
      dialog.className = 'application-dialog';
      const header = create('header'), title = create('h2', 'Browser service access');
      title.id = 'browser-service-access-title';
      dialog.setAttribute('aria-labelledby', title.id);
      const close = create('button', 'Done');
      close.type = 'button';
      close.onclick = () => dialog.close();
      header.append(title, close);
      const content = create('section');
      const description = create('p', 'Get separate Watson and Research access tokens from the site operator. Tokens survive a refresh in this tab. Use Clear token to remove access.');
      const health = create('p');
      health.setAttribute('role', 'status');
      content.append(description, health);
      const controls = ['watson', 'research'].map(lane => {
        const name = lane === 'watson' ? 'Watson' : 'Research';
        const label = create('label', name + ' access token');
        const token = create('input');
        token.type = 'password';
        token.maxLength = 256;
        token.autocomplete = 'off';
        label.append(token);
        const actions = create('div');
        actions.className = 'gumshoe-actions';
        const save = create('button', 'Use ' + name + ' token');
        const clear = create('button', 'Clear ' + name + ' token');
        save.type = clear.type = 'button';
        clear.onclick = () => {
          setAccessToken(lane, '');
          token.value = '';
          clear.hidden = true;
          health.textContent = 'The ' + name + ' token was cleared from this tab.';
        };
        save.onclick = () => {
          try {
            if (!token.value.trim()) throw Error('Enter the access token supplied by the site operator.');
            setAccessToken(lane, token.value);
            token.value = '';
            clear.hidden = false;
            health.textContent = 'This tab will use the supplied ' + name + ' token.';
          } catch (error) {
            health.textContent = error.message;
            token.focus();
          }
        };
        actions.append(save, clear);
        content.append(label, actions);
        return {lane, token, clear};
      });
      const setup = create('a', 'Deployment setup');
      setup.href = './web-service-setup.html';
      setup.target = '_blank';
      setup.rel = 'noopener';
      content.append(setup);
      dialog.append(header, content);
      dialog.addEventListener('close', () => { controls.forEach(({token}) => { token.value = ''; }); });
      document.body.append(dialog);
      accessDialog = {dialog, controls, health};
    }
    const {dialog, controls, health} = accessDialog;
    if (dialog.open) return;
    controls.forEach(({lane, clear}) => { clear.hidden = !accessTokens[lane]; });
    health.textContent = 'Checking the browser service…';
    dialog.showModal();
    (controls.find(({lane}) => !accessTokens[lane]) || controls[0]).token.focus();
    void status().then(value => {
      if (!dialog.open || health.textContent !== 'Checking the browser service…') return;
      const needed = [];
      if (value.requiresWatsonAccessToken && !accessTokens.watson) needed.push('Watson');
      if (value.requiresResearchAccessToken && !accessTokens.research) needed.push('Research');
      health.textContent = !value.available ? 'The browser service is unavailable. See deployment setup.'
        : needed.length ? 'Enter the ' + needed.join(' and ') + ' access token' + (needed.length > 1 ? 's.' : '.')
          : 'The browser service is available.';
    });
  }

  return {
    status, request, openAccessSettings, setAccessToken, prepareAudienceMedia, webJobConnectionStamp,
    async gumshoeConnections() { return gumshoeConnections(); },
    async saveGumshoeConnection(input) {
      const settings = readConnections();
      const provider = input?.provider;
      settings[provider] = normalizeConnection(input, settings[provider]);
      storage.setItem(storageKey, JSON.stringify(settings));
      return gumshoeConnections();
    },
    gumshoeModels(port) { return request('models', {port: Number(port || 11434)}); },
    testGumshoe(provider) { return request('test', {provider}, {providers: [provider]}); },
  };
}
