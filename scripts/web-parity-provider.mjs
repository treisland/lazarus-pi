import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { connectionOptions, GumshoeModelError, localModels, runModel } from '../electron/gumshoe-model.mjs';
import { generateBriefing } from '../electron/gumshoe-briefing.mjs';
import { runGumshoeJob } from '../electron/gumshoe-jobs.mjs';
import { investigate } from '../electron/gumshoe-run.mjs';
import { searchWatson } from '../electron/gumshoe-search.mjs';
import { extractSourceItems } from '../electron/gumshoe-source-extraction.mjs';
import { generateGumshoeSpeech, listGumshoeVoices } from '../electron/gumshoe-voice.mjs';
import sourceCapture from '../electron/source-capture.cjs';
import research from '../electron/research-fetch.cjs';
import linkPreview from '../electron/link-preview.cjs';
import youtube from '../electron/youtube-titles.cjs';
import attachmentImage from '../electron/attachment-image.cjs';
import { validPublicURL } from '../src/research-watches.mjs';
import { createWebAudienceMedia } from './web-audience-media.mjs';
import { maxBriefingRequestBytes, readWebBriefingExport, renderWebBriefingExport } from './web-briefing-export.mjs';

const prefix = '/api/parity/';
const credential = /^[\x21-\x7e]{1,4096}$/;
const accessToken = /^[A-Za-z0-9_-]{32,256}$/;
const maxRequestBytes = 2 * 1024 * 1024;
const maxWatchReplyItemBytes = 20 * 1024 * 1024;
const cloudModels = ['openai', 'anthropic'];
const connectors = ['brave', 'firecrawl', 'elevenlabs'];
const operations = new Set(['models', 'test', 'run', 'jobs', 'search', 'extract', 'briefing',
  'voice-list', 'voice', 'capture', 'watch', 'preview', 'youtube-title', 'attachment-image', 'audience-media',
  'briefing-export']);
const streamed = new Set(['run', 'jobs']);
const researchOperations = new Set(['jobs', 'search', 'capture', 'watch', 'preview', 'youtube-title', 'attachment-image', 'audience-media']);
const researchProviders = new Set(['brave', 'firecrawl']);
const parseCredential = z.string().regex(credential);
const modelRecord = z.strictObject({
  model: z.string().max(160).optional(), port: z.number().int().min(1).max(65535).optional(),
  key: parseCredential.optional(),
});
const keyRecord = z.strictObject({ key: parseCredential.optional() });
const requestSchema = z.strictObject({
  input: z.unknown(),
  connections: z.strictObject({
    ollama: modelRecord.optional(),
    openai: modelRecord.optional(),
    anthropic: modelRecord.optional(),
    brave: keyRecord.optional(),
    firecrawl: keyRecord.optional(),
    elevenlabs: keyRecord.optional(),
  }).optional(),
  project: z.strictObject({
    sources: z.array(z.record(z.string(), z.unknown())).max(20),
    recordFields: z.array(z.record(z.string(), z.unknown())).max(1).optional(),
  }).optional(),
});
const sourceURL = z.string().max(3000).refine(validPublicURL);
const captureInput = z.strictObject({
  token: z.string().length(36).optional(), url: sourceURL, discover: z.boolean(),
  origin: z.string().max(3000).optional(), textOnly: z.boolean().optional(),
});
const modelTestResult = z.object({ ready: z.boolean() });
const imageInput = z.strictObject({imageUrl:sourceURL, pageUrl:sourceURL.optional(), title:z.string().max(200).optional()});
const watchInput = z.object({
  kind:z.enum(['rss','page']), urls:z.array(z.string().max(4000).refine(validPublicURL)).min(1).max(20),
  requestBudget:z.number().int().min(1).max(20), runBudgetSeconds:z.number().int().min(15).max(120).optional(),
  cursor:z.number().int().min(0).max(20).optional(),
});

function loadConfiguration(env) {
  if (env.PARITY_WEB_ENABLED !== '1') return null;
  const siteOrigin = env.PARITY_WEB_ORIGIN;
  let site;
  try { site = new URL(siteOrigin); }
  catch { throw Error('Set PARITY_WEB_ORIGIN to the exact browser origin.'); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(site.hostname);
  if (site.origin !== siteOrigin || (site.protocol !== 'https:' && !(local && site.protocol === 'http:'))) {
    throw Error('PARITY_WEB_ORIGIN must be an HTTPS or loopback HTTP origin without a trailing slash.');
  }
  const watson = env.PARITY_WEB_WATSON_ACCESS_TOKEN || '';
  const researchToken = env.PARITY_WEB_RESEARCH_ACCESS_TOKEN || '';
  if ([watson, researchToken].some(token => token && !accessToken.test(token))) {
    throw Error('Use 32–256 base64url characters for each configured parity access token.');
  }
  if (watson && watson === researchToken) throw Error('Use distinct Watson and Research access tokens.');
  const ollamaOrigin = env.PARITY_WEB_OLLAMA_URL || ((local || watson) ? 'http://127.0.0.1:11434' : '');
  let ollama;
  try { if (ollamaOrigin) ollama = new URL(ollamaOrigin); }
  catch { throw Error('Set PARITY_WEB_OLLAMA_URL to the trusted Ollama service origin.'); }
  if (ollama && (!['http:', 'https:'].includes(ollama.protocol) || ollama.username || ollama.password ||
    ollama.pathname !== '/' || ollama.search || ollama.hash)) {
    throw Error('PARITY_WEB_OLLAMA_URL must be the trusted Ollama service origin.');
  }
  return { siteOrigin, tokens:{watson:Buffer.from(watson), research:Buffer.from(researchToken)}, ollama,
    audienceMedia:env.PARITY_WEB_AUDIENCE_MEDIA === '1' };
}

function guardToken(header, expected) {
  if (!expected.length) return true;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const raw = header.slice(7);
  if (!accessToken.test(raw)) return false;
  const token = Buffer.from(raw);
  return token.length === expected.length && timingSafeEqual(token, expected);
}

function sendJSON(response, status, value, headers = {}) {
  if (response.destroyed || response.writableEnded) return;
  response.writeHead(status, {'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', ...headers});
  response.end(JSON.stringify(value));
}

function body(request, limit = maxRequestBytes, timeout = 10000) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    const finish = (error, value) => {
      clearTimeout(timer);
      request.off('data', data);
      request.off('end', end);
      request.off('error', closed);
      request.off('close', closed);
      if (!error) { resolve(value); return; }
      request.pause();
      reject(error);
    };
    const data = chunk => {
      bytes += chunk.length;
      if (bytes > limit) finish({ status: 413, message: 'The request exceeds the case context limit.' });
      else chunks.push(chunk);
    };
    const end = () => {
      try { finish(null, JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(Buffer.concat(chunks)))); }
      catch { finish({ status: 400, message: 'Send a valid JSON request.' }); }
    };
    const closed = () => finish({ status: 400, message: 'The request ended early.' });
    const timer = setTimeout(() => finish({ status: 408, message: 'The request timed out.' }), timeout);
    request.on('data', data);
    request.once('end', end);
    request.once('error', closed);
    request.once('close', closed);
  });
}

function loadConnections(records, config) {
  return {
    async get(provider) {
      const record = records?.[provider];
      if (provider === 'ollama') {
        if (!config.ollama) throw new GumshoeModelError('The site operator has not configured Ollama. Choose a hosted provider and save your API key.');
        const port = Number(config.ollama.port || (config.ollama.protocol === 'https:' ? 443 : 80));
        const settings = connectionOptions({ provider, model: record?.model, port });
        if (/(?:[:\-]cloud)$/i.test(settings.model)) throw Error('Choose an installed local model.');
        return { settings: {...settings, ollamaBaseURL: config.ollama.origin} };
      }
      if (!cloudModels.includes(provider) && !connectors.includes(provider)) throw Error('Choose a configured provider.');
      if (!record?.key) throw new GumshoeModelError('Save the provider key in your browser settings.');
      return { settings: cloudModels.includes(provider) ? connectionOptions({provider, model: record.model}) : {provider}, key: record.key };
    },
  };
}

const titleForVideo = youtube.youtubeTitles();

async function execute(operation, envelope, config, signal, progress) {
  const {input, project} = envelope;
  const connections = loadConnections(envelope.connections, config);
  switch (operation) {
    case 'models': return config.ollama ? localModels(undefined, {baseURL: config.ollama.origin, signal}) : [];
    case 'test': {
      const provider = z.strictObject({provider: z.enum(['ollama', ...cloudModels, ...connectors])}).parse(input).provider;
      const {settings, key} = await connections.get(provider);
      if (provider === 'elevenlabs') {
        await listGumshoeVoices(key, signal);
        return true;
      }
      if (connectors.includes(provider)) {
        await searchWatson({backend:provider, query:'Lazarus PI test', limit:1}, connections, signal);
        return true;
      }
      const result = await runModel(settings, key, {
        system:'Return a structured response.', prompt:'Set the value of ready to true.', schema:modelTestResult, signal,
      });
      if (!result.ready) throw Error('The provider did not confirm the test.');
      return true;
    }
    case 'run': return investigate(input, connections, signal, (stage, detail) => progress({stage, ...detail}));
    case 'jobs': return runGumshoeJob(input, connections, signal, progress, {project});
    case 'search': return searchWatson(input, connections, signal);
    case 'extract': return extractSourceItems(input, connections, signal);
    case 'briefing': return generateBriefing(input, connections, signal);
    case 'voice-list': return listGumshoeVoices((await connections.get('elevenlabs')).key, signal);
    case 'voice': {
      const {key} = await connections.get('elevenlabs');
      const {bytes, text} = await generateGumshoeSpeech(key, input, signal);
      return {token:null, audio:bytes.toString('base64'), text};
    }
    case 'capture': {
      const options = captureInput.parse(input);
      if (options.origin !== undefined && new URL(options.origin).origin !== options.origin) throw Error('Enter a valid source origin.');
      if (options.textOnly && (options.discover || options.origin === undefined)) throw Error('Text-only capture requires the source origin.');
      const result = await sourceCapture.captureSourcePage(options.url, {...options, signal,
        decodeThumbnail(bytes, type) {
          const mime = type.split(';')[0].trim().toLowerCase();
          return {mime, data:bytes.toString('base64')};
        },
      });
      const {thumbnail, thumbnailFallback, ...capture} = result;
      return thumbnail ? {...capture, thumbnailFallback:thumbnail} : capture;
    }
    case 'watch': return research.runWatch(watchInput.parse(input), research.fetchPublic, signal,
      {maxReplyItemBytes:maxWatchReplyItemBytes});
    case 'preview': {
      const {url} = z.strictObject({url:sourceURL}).parse(input);
      const {title, description, image} = await linkPreview.linkPreview(url, (value, options) => research.fetchPublic(value, {...options, signal}));
      return {title, description, ...(image && {image:{type:image.type, data:image.bytes.toString('base64')}})};
    }
    case 'youtube-title': return titleForVideo(input?.id);
    case 'attachment-image': {
      const {item, imageOrigin} = await attachmentImage.prepareAttachmentImage(imageInput.parse(input), (value, options) => research.fetchPublic(value, {...options, signal}));
      return {name:item.name, bytes:item.bytes.toString('base64'), imageOrigin};
    }
    default: throw Error('Unknown provider operation.');
  }
}

export function createWebParityProvider({env = process.env, audienceMediaOptions} = {}) {
  const config = loadConfiguration(env);
  const audienceMedia = config?.audienceMedia && createWebAudienceMedia(audienceMediaOptions);
  let active = 0, starts = [];
  let briefingActive = false, briefingStarts = [];
  return async (request, response) => {
    if (!request.url?.startsWith(prefix)) return false;
    const operation = request.url.slice(prefix.length);
    if (operation === 'status') {
      if (request.method !== 'GET') sendJSON(response, 405, {error:'Use GET for provider status.'}, {Allow:'GET'});
      else sendJSON(response, 200, {available:Boolean(config),
        requiresAccessToken:Boolean(config?.tokens.watson.length || config?.tokens.research.length),
        requiresWatsonAccessToken:Boolean(config?.tokens.watson.length),
        requiresResearchAccessToken:Boolean(config?.tokens.research.length),
        ...(audienceMedia && {audienceMedia:true, briefingExport:true}),
        ...(config?.ollama && {ollamaPort:Number(config.ollama.port || (config.ollama.protocol === 'https:' ? 443 : 80))})});
      return true;
    }
    function reject(status, error) {
      sendJSON(response, status, {error}, {Connection:'close'});
      return true;
    }
    if (!operations.has(operation)) return reject(404, 'Unknown provider operation.');
    if (request.method !== 'POST') return reject(405, 'Use POST for provider operations.');
    if (!config) return reject(503, 'Browser provider services are disabled.');
    if (request.headers.origin !== config.siteOrigin) return reject(403, 'Open the configured browser companion to use providers.');
    const authorized = lane => guardToken(request.headers.authorization, config.tokens[lane]);
    const lane = researchOperations.has(operation) ? 'research' : 'watson';
    if (operation === 'test' ? !authorized('watson') && !authorized('research') : !authorized(lane)) {
      return reject(401, 'Enter the access token for this service.');
    }
    if (operation === 'audience-media') {
      if (!audienceMedia) return reject(503, 'Server media preparation is disabled.');
      await audienceMedia(request, response);
      return true;
    }
    if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') return reject(415, 'Use application/json.');
    if (operation === 'briefing-export') {
      if (!audienceMedia) return reject(503, 'Server briefing export is disabled.');
      if (Number(request.headers['content-length']) > maxBriefingRequestBytes) {
        return reject(413, 'The briefing exceeds the upload limit.');
      }
      briefingStarts = briefingStarts.filter(time => Date.now() - time < 60000);
      if (briefingActive || briefingStarts.length >= 10) return reject(429, 'The briefing service is busy. Wait and try again.');
      briefingActive = true;
      briefingStarts.push(Date.now());
      const controller = new AbortController();
      const disconnect = () => controller.abort();
      response.once('close', disconnect);
      try {
        let raw, input;
        try { raw = await body(request, maxBriefingRequestBytes, 90000); }
        catch (error) { return reject(error.status, error.message); }
        try { input = readWebBriefingExport(raw); }
        catch { return reject(400, 'Check the briefing, narration and soundtrack before exporting.'); }
        const deadline = AbortSignal.timeout(90000);
        const signal = AbortSignal.any([controller.signal, deadline]);
        try {
          const result = await renderWebBriefingExport(input, signal);
          sendJSON(response, 200, {result});
        } catch {
          if (!controller.signal.aborted) return deadline.aborted ? reject(504, 'The briefing export timed out.')
            : reject(422, 'Could not prepare the briefing within the audio and download limits.');
        }
        return true;
      } finally {
        response.off('close', disconnect);
        briefingActive = false;
      }
    }
    if (Number(request.headers['content-length']) > maxRequestBytes) return reject(413, 'The request exceeds the case context limit.');
    starts = starts.filter(time => Date.now()-time < 60000);
    if (active >= 4 || starts.length >= 60) return reject(429, 'The browser service is busy. Wait and try again.');
    active++;
    try {
      let raw;
      try { raw = await body(request); }
      catch (error) { return reject(error.status, error.message); }
      const parsed = requestSchema.safeParse(raw);
      if (!parsed.success) return reject(400, 'Check the provider settings and request data.');
      const {input} = parsed.data;
      if (operation === 'test' && !authorized(researchProviders.has(input?.provider) ? 'research' : 'watson')) {
        return reject(401, 'Enter the access token for this provider.');
      }
      const modelJob = operation === 'jobs' && (input?.discovery?.backend === 'model' ||
        input?.task !== 'capture' && Array.isArray(input?.output) && input.output.some(kind => kind !== 'capture'));
      if (modelJob && !guardToken('Bearer ' + (request.headers['x-lazarus-watson-token'] || ''), config.tokens.watson)) {
        return reject(401, 'Model-assisted jobs also require the Watson access token.');
      }
      const controller = new AbortController();
      const disconnect = () => controller.abort();
      response.once('close', disconnect);
      if (response.destroyed) disconnect();
      const deadline = AbortSignal.timeout(streamed.has(operation) ? 240000 : 120000);
      const signal = AbortSignal.any([controller.signal, deadline]);
      const streaming = streamed.has(operation);
      function line(value) {
        if (signal.aborted || response.destroyed || response.writableEnded) return;
        response.write(JSON.stringify(value) + '\n');
      }
      try {
        signal.throwIfAborted();
        starts.push(Date.now());
        if (streaming) {
          response.writeHead(200, {'Cache-Control':'no-store', 'Content-Type':'application/x-ndjson; charset=utf-8', 'X-Accel-Buffering':'no'});
          response.flushHeaders();
        }
        const result = await execute(operation, parsed.data, config, signal, progress => { if (streaming) line({progress}); });
        signal.throwIfAborted();
        if (streaming) { line({result}); response.end(); }
        else sendJSON(response, 200, {result});
      } catch (error) {
        if (controller.signal.aborted) return true;
        const message = deadline.aborted ? 'The provider request timed out.' : error instanceof GumshoeModelError
          ? error.message : 'The provider could not complete this request. Check your settings and try again.';
        if (streaming) {
          if (!response.destroyed && !response.writableEnded) response.end(JSON.stringify({error:message}) + '\n');
        } else sendJSON(response, deadline.aborted ? 504 : 502, {error:message});
      } finally {
        response.off('close', disconnect);
      }
      return true;
    } finally {
      active--;
    }
  };
}
