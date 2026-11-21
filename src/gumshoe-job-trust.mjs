import { isVerifiedSource, sourceAssessment } from './source-assessment.mjs';

const publisherHost = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export const maxPublisherDomains = 8;

export function jobSourceRules(value) {
  if (value === undefined) return { verifiedOnly: false, minRating: 0, approvedDomains: [] };
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    Object.keys(value).some(key => !['verifiedOnly', 'minRating', 'approvedDomains'].includes(key))) {
    throw Error('Invalid source trust rules.');
  }
  const { verifiedOnly = false, minRating = 0, approvedDomains = [] } = value;
  if (typeof verifiedOnly !== 'boolean' || !Number.isInteger(minRating) || minRating < 0 || minRating > 5 ||
    !Array.isArray(approvedDomains) || approvedDomains.length > maxPublisherDomains) {
    throw Error('Choose a minimum rating from 0 to 5 and up to eight publisher domains.');
  }
  const domains = approvedDomains.map(domain => typeof domain === 'string' ? domain.trim().toLowerCase() : '');
  if (domains.some(domain => domain.length > 200 || !publisherHost.test(domain))) {
    throw Error('Enter publisher domains such as example.org without URLs, paths, or wildcards.');
  }
  return { verifiedOnly, minRating, approvedDomains: [...new Set(domains)] };
}

export const usesSavedSourceTrust = rules => Boolean(rules?.verifiedOnly || rules?.minRating);
export const usesJobSourceRules = rules => Boolean(usesSavedSourceTrust(rules) || rules?.approvedDomains?.length);

export function publisherMatches(host, domain) {
  return host === domain || host.endsWith('.' + domain);
}

export function publisherScopes(domain, rules) {
  if (!rules.approvedDomains.length) return [domain || ''];
  const queriedDomain = (domain || '').toLowerCase();
  return [...new Set(rules.approvedDomains.flatMap(approved => {
    if (!queriedDomain || publisherMatches(approved, queriedDomain)) return [approved];
    return publisherMatches(queriedDomain, approved) ? [queriedDomain] : [];
  }))];
}

export function qualifySavedSource(project, source, rules) {
  if (!source) return { outcome: 'skipped', reason: 'The linked case source is unavailable.' };
  const verified = isVerifiedSource(project, source);
  const { rating } = sourceAssessment(source);
  const reasons = [];
  if (rules.verifiedOnly && !verified) reasons.push('The saved source is not marked Verified.');
  if (rules.minRating && (rating === null || rating < rules.minRating)) {
    reasons.push(rating === null ? 'The saved source has no rating.' : 'Its rating of ' + rating + ' is below the minimum of ' + rules.minRating + '.');
  }
  if (reasons.length) return { outcome: 'skipped', reason: reasons.join(' ') };
  return { outcome: 'qualified', reason: [
    'Linked saved source', rules.verifiedOnly ? 'Verified' : '', rules.minRating ? 'Rating ' + rating + ' meets minimum ' + rules.minRating : '',
  ].filter(Boolean).join(' · ') };
}
