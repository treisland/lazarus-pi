export const personalities = {
  detective: ['Detective’s Assistant', 'Lead with what you found and point out a loose thread when there is one.'],
  skeptical: ['Skeptical Reviewer', 'Look for contradictions, shared sources, and conclusions that exceed the evidence.'],
  partner: ['Research Partner', 'Explore plausible alternatives and suggest a specific way to distinguish them.'],
  briefing: ['Briefing Assistant', 'Prioritize what changed, why it matters, and any decision the investigator faces.'],
};
export const tones = {
  conversational: ['Conversational', 'Use direct, natural phrasing.'],
  concise: ['Concise', 'Use short sentences and omit repetition.'],
  formal: ['Formal', 'Use neutral, professional wording.'],
};
export const defaultStyle = { personality: 'detective', tone: 'conversational' };
export function styleInstructions({ personality, tone } = {}) {
  return (Object.hasOwn(personalities, personality) ? personalities[personality] : personalities.detective)[1] + ' '
    + (Object.hasOwn(tones, tone) ? tones[tone] : tones.conversational)[1];
}

export function spokenGumshoeText(markdown) {
  const clean = value => value.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\(<?https?:\/\/[^)]+\)/gi, '$1')
    .replace(/<(?:https?:\/\/|www\.)[^>]+>/gi, '')
    .replace(/(?:https?:\/\/|www\.)[^\s<>]+/gi, '')
    .replace(/\[(?:S\d+|\d+)(?:\s*,\s*(?:S\d+|\d+))*\]/gi, '')
    .replace(/\bS\d+\b/g, '').replace(/\b[a-f0-9]{24,}\b/gi, '').replace(/<[^>]+>/g, '')
    .replace(/[*_~`]+/g, '').replace(/\s+([.,;:!?])/g, '$1').replace(/\s+/g, ' ').trim();
  let fence = null;
  const lines = String(markdown || '').split(/\r?\n/).filter(line => {
    const marker = /^\s*(```+|~~~+)/.exec(line)?.[1]?.[0];
    if (marker && (!fence || marker === fence)) { fence = fence ? null : marker; return false; }
    return !fence;
  });
  const output = [];
  let headers = null;
  const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(clean);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line.includes('|') && /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[index + 1] || '')) {
      headers = cells(line);
      index++;
      continue;
    }
    if (headers && line.includes('|')) {
      const values = cells(line);
      output.push(values.map((value, column) => value && (headers[column] ? headers[column] + ': ' + value : value)).filter(Boolean).join('. '));
      continue;
    }
    headers = null;
    const text = clean(line.replace(/^\s*(?:#{1,6}\s+|>\s*|[-+*]\s+|\d+[.)]\s+)/, ''));
    if (text && !/^[\s.,;:!?()[\]-]+$/.test(text)) output.push(text);
  }
  return output.filter(Boolean).map(line => /[.!?]$/.test(line) ? line : line + '.').join('\n');
}
