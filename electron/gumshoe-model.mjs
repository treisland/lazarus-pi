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

export function connectionOptions(input) {
  const provider = input?.provider;
  if (!['ollama', 'openai', 'anthropic'].includes(provider)) throw new Error('Select an AI provider.');
  const model = typeof input.model === 'string' ? input.model.trim() : '';
  if (!model || !/^[\w.:/-]{1,160}$/.test(model)) throw new Error('Enter a valid model ID.');
  const port = provider === 'ollama' ? Number(input.port || 11434) : null;
  if (provider === 'ollama' && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    throw new Error('Enter a valid Ollama port.');
  }
  return { provider, model, port };
}

export async function localModels(port = 11434) {
  const settings = connectionOptions({ provider: 'ollama', model: 'list', port });
  const response = await noRedirect(`http://127.0.0.1:${settings.port}/api/tags`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Ollama is unavailable.');
  return z.object({ models: z.array(z.object({ name: z.string() })).max(512) })
    .parse(await boundedJson(response)).models.map(model => model.name).filter(name => !name.endsWith(':cloud'));
}

export async function runModel(settings, key, { system, prompt, schema, signal, onSummary }) {
  const abortSignal = AbortSignal.any([AbortSignal.timeout(120000), ...(signal ? [signal] : [])]);
  if (settings.provider === 'ollama') {
    if (settings.model.endsWith(':cloud')) throw new Error('Select a local Ollama model.');
    const response = await noRedirect(`http://127.0.0.1:${settings.port}/api/chat`, {
      method: 'POST', signal: abortSignal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.model, stream: Boolean(onSummary), format: z.toJSONSchema(schema),
        options: { num_predict: 4096 },
        messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
      }),
    });
    if (!response.ok) throw new Error('Ollama could not complete the request.');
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
            if (chunk.error) throw new Error('Ollama stream failed.');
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
        if (!finished) throw new Error('Ollama stream ended early.');
        return schema.parse(JSON.parse(json));
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
    }
    const result = await boundedJson(response);
    if (typeof result.message?.content !== 'string' || result.message.content.length > 200000) {
      throw new Error('Ollama returned an invalid response.');
    }
    return schema.parse(JSON.parse(result.message.content));
  }
  if (!key) throw new Error('Save an API key for this provider.');
  const provider = settings.provider === 'openai' ? createOpenAI : createAnthropic;
  const options = {
    model: provider({ apiKey: key, fetch: noRedirect, baseURL: settings.provider === 'openai' ? 'https://api.openai.com/v1' : 'https://api.anthropic.com/v1' })(settings.model),
    providerOptions: settings.provider === 'openai' ? { openai: { store: false } } : undefined,
    system, prompt, output: Output.object({ schema }), abortSignal, maxRetries: 0, maxOutputTokens: 4096,
  };
  if (onSummary) {
    const stream = streamText(options);
    let previous;
    for await (const partial of stream.partialOutputStream) {
      if (typeof partial?.summary !== 'string' || partial.summary === previous) continue;
      previous = partial.summary;
      onSummary(previous.slice(0, 5000));
    }
    return await stream.output;
  }
  return (await generateText(options)).output;
}

export async function searchWithModel(settings, key, { query, domain, limit, signal }) {
  if (settings.provider !== 'openai' || !key) throw new Error('Model web search requires a configured OpenAI connection.');
  const openai = createOpenAI({ apiKey: key, fetch: noRedirect, baseURL: 'https://api.openai.com/v1' });
  const result = await generateText({
    model: openai.responses(settings.model),
    prompt: 'Find up to ' + limit + ' public sources for this query on ' + domain + '. Cite the original URLs. Query: ' + query,
    tools: { web_search: openai.tools.webSearch({ externalWebAccess: true, filters: { allowedDomains: [domain] } }) },
    toolChoice: { type: 'tool', toolName: 'web_search' },
    providerOptions: { openai: { store: false } },
    abortSignal: signal, maxRetries: 0, maxOutputTokens: 1500,
  });
  return result.sources.filter(source => source.sourceType === 'url').map(({ url, title }) => ({ url, title }));
}
