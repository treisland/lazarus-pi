import { z } from 'zod';
import { canonicalURL, validPublicURL } from '../src/research-watches.mjs';
import { boundedJson } from './gumshoe-model.mjs';

const domain = z.string().regex(/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i).max(200);
export const discoverySchema = z.object({
  snippetsOnly: z.boolean().optional(),
  backend: z.enum(['brave', 'firecrawl', 'model']).default('brave'),
  query: z.string().trim().min(1).max(300),
  domain: z.union([domain, z.literal('')]).default(''),
  limit: z.number().int().min(1).max(20),
  mode: z.enum(['web', 'news']).default('web'),
  freshness: z.enum(['any', 'hour', 'day', 'week']).default('any'),
});
const previewSchema = discoverySchema.extend({
  backend: z.enum(['brave', 'firecrawl']),
});

export function supportsSearchOptions(backend, mode, freshness) {
  if (backend === 'model') return mode === 'web' && freshness === 'any';
  return (mode !== 'news' || backend === 'brave') && (freshness !== 'hour' || backend === 'firecrawl');
}

export function monitoringFreshness(freshness, previousAt, now = Date.now()) {
  if (!previousAt || freshness === 'any') return freshness;
  const elapsed = now - Date.parse(previousAt);
  const windows = { hour: 3600000, day: 86400000, week: 604800000 };
  const lookback = elapsed + Math.min(elapsed / 2, windows.hour);
  if (lookback <= windows[freshness]) return freshness;
  if (freshness === 'hour' && lookback <= windows.day) return 'day';
  return lookback <= windows.week ? 'week' : 'any';
}

export function approvedHost(host, domain) {
  return !domain || host === domain || host.endsWith('.' + domain);
}

export async function searchWatson(raw, connections, signal, request = fetch, onExcludedHost) {
  const { backend, query, domain, limit, mode, freshness } = previewSchema.parse(raw);
  if (!supportsSearchOptions(backend, mode, freshness)) throw new Error('This provider does not support the selected search options.');
  const { key } = await connections.get(backend);
  if (!key) throw new Error('Save a key for the selected search provider in Watson settings.');
  let url, options;
  if (backend === 'firecrawl') {
    url = new URL('https://api.firecrawl.dev/v2/search');
    const tbs = { hour: 'qdr:h', day: 'qdr:d', week: 'qdr:w' }[freshness];
    options = {
      method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, limit, sources: ['web'], ...(domain ? { includeDomains: [domain] } : {}), ...(tbs ? { tbs } : {}) }),
    };
  } else {
    url = new URL(mode === 'news' ? 'https://api.search.brave.com/res/v1/news/search' : 'https://api.search.brave.com/res/v1/web/search');
    url.searchParams.set('q', domain ? query + ' site:' + domain : query);
    url.searchParams.set('count', String(limit));
    if (freshness !== 'any') url.searchParams.set('freshness', freshness === 'day' ? 'pd' : 'pw');
    options = { headers: { 'X-Subscription-Token': key, Accept: 'application/json' } };
  }
  const response = await request(url, { ...options, redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]) });
  if (!response.ok) throw new Error('The search provider could not complete the request.');
  const payload = await boundedJson(response);
  const hits = backend === 'firecrawl' ? payload.data?.web : mode === 'news' ? payload.results : payload.web?.results;
  if (hits !== undefined && !Array.isArray(hits)) throw new Error('Invalid search response.');
  const results = new Map();
  for (const hit of (hits || []).slice(0, limit)) {
    if (typeof hit?.url !== 'string' || hit.url.length > 4000 || !validPublicURL(hit.url)) continue;
    const url = new URL(hit.url);
    if (!approvedHost(url.hostname, domain)) { onExcludedHost?.(url.hostname); continue; }
    const canonical = canonicalURL(url.href);
    if (results.has(canonical)) continue;
    results.set(canonical, {
      url: url.href, title: String(hit.title || url.hostname).slice(0, 200),
      description: String(hit.description || '').slice(0, 600),
      reportedDate: String(hit.page_age || hit.age || hit.date || '').slice(0, 100),
    });
  }
  return { results: [...results.values()], matches: hits?.length || 0, limitReached: (hits?.length || 0) >= limit || payload.query?.more_results_available === true };
}
