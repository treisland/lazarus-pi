import {validPublicURL} from './research-watches.mjs';

export function leadQuery({terms, refinement}) {
 return [terms.trim(), refinement.trim()].filter(Boolean).join(' ');
}

export function validLead(lead) {
 return Boolean(lead && typeof lead.id === 'string' && lead.id.length <= 200 &&
  ['card','evidence','source','link','text'].includes(lead.kind) &&
  typeof lead.originId === 'string' && lead.originId.length <= 3000 &&
  typeof lead.terms === 'string' && typeof lead.refinement === 'string' &&
  leadQuery(lead).length > 0 && leadQuery(lead).length <= 300 &&
  ['brave','firecrawl'].includes(lead.provider) &&
  (lead.crawl === null || (lead.crawl && typeof lead.crawl.url === 'string' && lead.crawl.url.length <= 3000 &&
   validPublicURL(lead.crawl.url) && Number.isInteger(lead.crawl.pages) && lead.crawl.pages >= 1 && lead.crawl.pages <= 10)));
}

export function leadJobInput(lead, schedule) {
 if (!validLead(lead)) throw Error('Enter search terms up to 300 characters and a valid public crawl address.');
 const query = leadQuery(lead);
 return {
  title: query.slice(0,180), goal:'', output:['capture'], schedule, lead:structuredClone(lead),
  task: lead.crawl ? 'capture' : 'web',
  resources:lead.crawl ? [{kind:'url', value:lead.crawl.url, title:'Approved site', capture:'direct', crawlPages:lead.crawl.pages}] : [],
  discovery:lead.crawl ? null : {backend:lead.provider,query,domain:'',limit:10,mode:'web',freshness:'any',snippetsOnly:true},
 };
}

export function leadScope(lead) {
 if (!lead) return '';
 return lead.crawl ? 'Crawl ' + lead.crawl.url + ' (up to ' + lead.crawl.pages + ' pages on ' + new URL(lead.crawl.url).origin + ')'
  : 'Search ' + lead.provider + ' for “' + leadQuery(lead) + '”';
}
