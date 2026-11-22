import { generateText, Output, parsePartialJson, streamText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';

const noRedirect = (url, options) => fetch(url, { ...options, redirect: 'error' });

export async function boundedJson(response, maxBytes = 1024 * 1024) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Missing response body.');
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error('Response exceeds the configured limit.');
      chunks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function connectionOptions(input, {ollamaBaseURL} = {}) {
  const provider = input?.provider;
  if (!['ollama', 'openai', 'anthropic'].includes(provider)) throw new Error('Select an AI provider.');
  const model = typeof input.model === 'string' ? input.model.trim() : '';
  if (!model || !/^[\w.:/-]{1,160}$/.test(model)) throw new Error('Enter a valid model ID.');
  const port = provider === 'ollama' ? Number(input.port || 11434) : null;
  if (provider === 'ollama' && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    throw new Error('Enter a valid Ollama port.');
  }
  return { provider, model, port, ...(provider === 'ollama' && ollamaBaseURL && {ollamaBaseURL}) };
}

export async function localModels(port = 11434, {baseURL, signal} = {}) {
  const settings = connectionOptions({ provider: 'ollama', model: 'list', port });
  const timeout = AbortSignal.timeout(5000);
  const response = await noRedirect(`${baseURL ?? `http://127.0.0.1:${settings.port}`}/api/tags`, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new Error('Ollama is unavailable.');
  return z.object({ models: z.array(z.object({ name: z.string() })).max(512) })
    .parse(await boundedJson(response)).models.map(model => model.name).filter(name => !name.endsWith(':cloud'));
}

export class GumshoeModelError extends Error {}

export async function runModel(settings, key, request) {
  const timeout = AbortSignal.timeout(120000);
  let streamed = false;
  try {
    return await requestModel(settings, key, {
      ...request,
      signal: AbortSignal.any([timeout, ...(request.signal ? [request.signal] : [])]),
      onSummary: request.onSummary && (text => { streamed ||= Boolean(text.trim()); request.onSummary(text); }),
    });
  } catch (error) {
    if (request.signal?.aborted || error instanceof GumshoeModelError) throw error;
    const status = error.statusCode;
    if (timeout.aborted) throw new GumshoeModelError('The model timed out. Try again with a smaller evidence selection.');
    if (status === 401 || status === 403) throw new GumshoeModelError('The model provider rejected access. Check the API key and permissions in Watson settings.');
    if (status === 429) throw new GumshoeModelError('The model provider hit a rate or quota limit. Wait and retry, or switch models.');
    if (status === 400 || status === 404) throw new GumshoeModelError('The model provider rejected the request. Check the configured model or reduce the evidence included.');
    if (error.usage) request.onUsage?.(tokenUsage(error.usage));
    checkStructuredFinish(error.finishReason);
    if (error instanceof SyntaxError || error.name === 'ZodError' || /NoObjectGenerated|TypeValidation|JSONParse/.test(error.name || '')) {
      throw new GumshoeModelError('The model returned an incomplete or invalid structured reply. Retry or switch models.');
    }
    throw new GumshoeModelError(streamed ? 'The model stopped sending its reply before it finished. Retry or switch models.' : 'The model connection failed. Check the provider in Watson settings and retry.');
  }
}

async function requestModel(settings, key, { system, prompt, schema, signal: abortSignal, onSummary, onUsage }) {
  if (settings.provider === 'ollama') {
    onUsage?.({ outputLimit: 4096 });
    if (settings.model.endsWith(':cloud')) throw new Error('Select a local Ollama model.');
    const response = await noRedirect(`${settings.ollamaBaseURL ?? `http://127.0.0.1:${settings.port}`}/api/chat`, {
      method: 'POST', signal: abortSignal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.model, stream: Boolean(onSummary), format: z.toJSONSchema(schema),
        options: { num_predict: 4096 },
        messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
      }),
    });
    if (!response.ok) throw new GumshoeModelError(response.status === 404 ? 'Ollama could not find the configured model.' : 'Ollama rejected the request. Check the model and try again.');
    if (onSummary && response.headers.get('content-type')?.includes('ndjson')) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = '', json = '', size = 0, finished = false, previous;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          size += value?.byteLength || 0;
          if (size > 1024 * 1024) throw new Error('Ollama stream exceeds the response limit.');
          pending += decoder.decode(value, { stream: !done });
          const lines = pending.split('\n');
          pending = done ? '' : lines.pop();
          for (const line of lines) {
            if (!line.trim()) continue;
            const chunk = JSON.parse(line);
            if (chunk.error) throw new GumshoeModelError('Ollama reported an error while generating the reply. Retry or switch models.');
            if (chunk.done) onUsage?.({ inputTokens: chunk.prompt_eval_count, outputTokens: chunk.eval_count });
            if (chunk.done_reason === 'length') throw new GumshoeModelError('Ollama reached its reply limit. Ask for a shorter answer or switch models.');
            json += chunk.message?.content || '';
            finished ||= chunk.done === true;
          }
          const { value: partial } = await parsePartialJson(json);
          if (typeof partial?.summary === 'string' && partial.summary !== previous) {
            previous = partial.summary;
            onSummary(previous.slice(0, 5000));
          }
          if (done) break;
        }
        if (!finished) throw new GumshoeModelError('The Ollama reply ended before it was complete. Retry or switch models.');
        return schema.parse(JSON.parse(json));
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
    }
    const result = await boundedJson(response);
    onUsage?.({ inputTokens: result.prompt_eval_count, outputTokens: result.eval_count });
    checkStructuredFinish(result.done_reason);
    if (typeof result.message?.content !== 'string' || result.message.content.length > 200000) {
      throw new Error('Ollama returned an invalid response.');
    }
    return schema.parse(JSON.parse(result.message.content));
  }
  if (!key) throw new Error('Save an API key for this provider.');
  const openai = settings.provider === 'openai';
  const gpt5Reasoning = openai && /^gpt-5(?:-mini)?(?:-\d{4}-\d{2}-\d{2})?$/.test(settings.model);
  const provider = openai ? createOpenAI : createAnthropic;
  const options = {
    model: provider({ apiKey: key, fetch: noRedirect, baseURL: settings.provider === 'openai' ? 'https://api.openai.com/v1' : 'https://api.anthropic.com/v1' })(settings.model),
    providerOptions: openai ? { openai: { store: false, ...(gpt5Reasoning ? { reasoningEffort: 'low' } : {}) } } : undefined,
    system, prompt, output: Output.object({ schema }), abortSignal, maxRetries: 0, maxOutputTokens: gpt5Reasoning ? (onSummary ? 8192 : 12288) : 4096,
  };
  onUsage?.({ outputLimit: options.maxOutputTokens });
  if (onSummary) {
    const stream = streamText(options);
    let previous;
    for await (const partial of stream.partialOutputStream) {
      if (typeof partial?.summary !== 'string' || partial.summary === previous) continue;
      previous = partial.summary;
      onSummary(previous.slice(0, 5000));
    }
    const reason = await stream.finishReason;
    if (onUsage) onUsage(tokenUsage(await stream.usage));
    checkStructuredFinish(reason);
    return await stream.output;
  }
  const response = await generateText(options);
  onUsage?.(tokenUsage(response.usage));
  checkStructuredFinish(response.finishReason);
  return response.output;
}

function tokenUsage(usage) {
  return { inputTokens: usage?.inputTokens, outputTokens: usage?.outputTokens,
    reasoningTokens: usage?.outputTokenDetails?.reasoningTokens };
}

function checkStructuredFinish(reason) {
  if (reason === 'length') throw new GumshoeModelError('The model reached its output limit before finishing the structured reply. Try a narrower request or switch models.');
  if (reason === 'content-filter') throw new GumshoeModelError('The provider did not return the requested structured reply. Revise the request and try again.');
}

export async function searchWithModel(settings, key, { query, domain, limit, signal }) {
  if (settings.provider !== 'openai' || !key) throw new Error('Model web search requires a configured OpenAI connection.');
  const openai = createOpenAI({ apiKey: key, fetch: noRedirect, baseURL: 'https://api.openai.com/v1' });
  const result = await generateText({
    model: openai.responses(settings.model),
    prompt: 'Find up to ' + limit + ' public sources for this query' + (domain ? ' on ' + domain : '') + '. Cite the original URLs. Query: ' + query,
    tools: { web_search: openai.tools.webSearch({ externalWebAccess: true, ...(domain ? { filters: { allowedDomains: [domain] } } : {}) }) },
    toolChoice: { type: 'tool', toolName: 'web_search' },
    providerOptions: { openai: { store: false } },
    abortSignal: signal, maxRetries: 0, maxOutputTokens: 1500,
  });
  return result.sources.filter(source => source.sourceType === 'url').map(({ url, title }) => ({ url, title }));
}
