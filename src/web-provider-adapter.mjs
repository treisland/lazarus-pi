export function createWebProviderAdapter(client, {available, audienceMedia, briefingExport, requiresWatsonAccessToken, requiresResearchAccessToken, getProject}) {
  const pending = new Map();
  const chatProgress = new Set();
  const jobsProgress = new Set();
  const captureProgress = new Set();

  function stop(key) {
    pending.get(key)?.abort();
    pending.delete(key);
  }
  function subscribe(listeners, listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  async function request(operation, input, settings = {}) {
    const {key = operation, ...options} = settings;
    stop(key);
    const controller = new AbortController();
    pending.set(key, controller);
    try {
      return await client.request(operation, input, {...options, signal: controller.signal});
    } finally {
      if (pending.get(key) === controller) pending.delete(key);
    }
  }
  const model = input => [input?.provider].filter(Boolean);
  const dataBytes = value => Uint8Array.from(atob(value), character => character.charCodeAt(0));
  const emit = (listeners, value) => listeners.forEach(listener => listener(value));
  return {
    webParity: available,
    ...(audienceMedia && {prepareAudienceMedia: client.prepareAudienceMedia}),
    webBriefingExport: Boolean(briefingExport),
    ...(briefingExport && {prepareWatsonBriefing: input => request('briefing-export', input)}),
    webJobConnectionStamp: client.webJobConnectionStamp,
    ...((requiresWatsonAccessToken || requiresResearchAccessToken) && {
      openBrowserServiceSettings: () => client.openAccessSettings({watson:requiresWatsonAccessToken, research:requiresResearchAccessToken}),
    }),
    gumshoeConnections: client.gumshoeConnections,
    saveGumshoeConnection: client.saveGumshoeConnection,
    gumshoeModels: client.gumshoeModels,
    testGumshoe: client.testGumshoe,
    runGumshoe: input => request('run', input, {
      providers: [...model(input), ...(input.firecrawl ? ['firecrawl'] : [])],
      onProgress: value => emit(chatProgress, value),
    }),
    cancelGumshoe: async () => stop('run'),
    onGumshoeProgress: listener => subscribe(chatProgress, listener),
    searchWatson: input => request('search', input, {providers: [input.backend]}),
    runGumshoeJob(input) {
      const project = getProject();
      const ids = new Set(input.resources.filter(resource => resource.kind === 'source').map(resource => resource.value));
      const verification = project.recordFields?.find(field => field.semantic === 'source-verification');
      const sources = project.sources.filter(source => ids.has(source.id)).map(source => {
        const {id, kind, title, url, description, assessment, webCaptures, youtubeTranscript, gumshoeJobPrivate,
          privateNoteId, gumshoeVersion, gumshoeJobKey, gumshoeCaptureText, gumshoeCaptureKind} = source;
        return {id, kind, title, url, description, assessment, webCaptures: webCaptures?.slice(-1),
          youtubeTranscript, gumshoeJobPrivate, privateNoteId, gumshoeVersion, gumshoeJobKey, gumshoeCaptureText,
          gumshoeCaptureKind, ...(verification && {fieldValues: {[verification.id]: source.fieldValues?.[verification.id]}})};
      });
      const backend = input.discovery?.backend;
      const providers = [...model(input), backend === 'model' ? 'openai' : backend,
        ...(input.resources.some(resource => ['firecrawl', 'transcript'].includes(resource.capture)) ? ['firecrawl'] : [])].filter(Boolean);
      return request('jobs', input, {
        providers, ...(sources.length && {project: {sources, recordFields: verification ? [verification] : []}}),
        onProgress: value => emit(jobsProgress, value),
      });
    },
    cancelGumshoeJob: async () => stop('jobs'),
    onGumshoeJobProgress: listener => subscribe(jobsProgress, listener),
    extractGumshoeSource: (input, id) => request('extract', input, {key: 'extract:' + id, providers: model(input)}),
    cancelGumshoeSourceExtraction: async id => stop('extract:' + id),
    generateGumshoeBriefing: (input, id) => request('briefing', input, {key: 'briefing:' + id, providers: model(input)}),
    cancelGumshoeBriefing: async id => stop('briefing:' + id),
    gumshoeVoiceList: () => request('voice-list', null, {providers: ['elevenlabs']}),
    generateGumshoeVoice: input => request('voice', input, {key: 'voice:' + input.requestId, providers: ['elevenlabs']}),
    cancelGumshoeVoice: async id => stop('voice:' + id),
    async captureSourcePage(input) {
      emit(captureProgress, {token: input.token});
      const result = await request('capture', input, {key: 'capture:' + input.token});
      if (result.thumbnailFallback) {
        const {data, ...metadata} = result.thumbnailFallback;
        result.thumbnailFallback = {...metadata, bytes: dataBytes(data)};
      }
      return result;
    },
    ...(available && {
      fetchYouTubeTitle: id => request('youtube-title', {id}, {key: 'youtube-title:' + id}),
      async fetchLinkPreview(url) {
        const result = await request('preview', {url});
        if (result?.image) result.image = {type: result.image.type, bytes: dataBytes(result.image.data)};
        return result;
      },
      async fetchWebAttachment(input) {
        const result = await request('attachment-image', input);
        return {...result, bytes: dataBytes(result.bytes)};
      },
    }),
    onSourceCaptureProgress: listener => subscribe(captureProgress, listener),
    cancelSourceCapture: async token => stop('capture:' + token),
    runResearchWatch: ({kind, urls, requestBudget, runBudgetSeconds, cursor}) =>
      request('watch', {kind, urls, requestBudget, runBudgetSeconds, cursor}),
    cancelWebProviderRequests() {
      for (const key of pending.keys()) stop(key);
    },
  };
}
