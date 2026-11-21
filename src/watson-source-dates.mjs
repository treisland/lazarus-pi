const months = 'January February March April May June July August September October November December'.split(' ');
const namedMonth = '(' + months.map(name => name + '|' + (name === 'September' ? 'Sept?' : name.slice(0, 3)) + '\\.?').join('|') + ')';
const writtenDates = [
  { pattern: new RegExp('\\b' + namedMonth + '\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,)?\\s+(\\d{4})\\b', 'gi'), monthFirst: true },
  { pattern: new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+' + namedMonth + '\\s+(\\d{4})\\b', 'gi'), monthFirst: false },
];
const uncertain = /\b(around|about|approximately|circa)\s*$/i;
const publication = /\b(?:published|posted|last updated|publication date)(?: on)?\s*[:—-]?\s*$/i;

export function sourceDateMatch(passage, date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null;
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || !parsed.toISOString().startsWith(date)) return null;

  const matches = [...passage.matchAll(new RegExp('(?:^|[^0-9])(' + date + ')(?![0-9])', 'g'))]
    .map(match => match.index + match[0].length - date.length);
  for (const { pattern, monthFirst } of writtenDates) {
    for (const match of passage.matchAll(pattern)) {
      const [, first, second, year] = match;
      const month = monthFirst ? first : second;
      const day = monthFirst ? second : first;
      const monthIndex = months.findIndex(name => name.slice(0, 3).toLowerCase() === month.slice(0, 3).toLowerCase());
      const explicit = year + '-' + String(monthIndex + 1).padStart(2, '0') + '-' + day.padStart(2, '0');
      if (explicit === date) matches.push(match.index);
    }
  }
  for (const position of matches.sort((a, b) => a - b)) {
    const before = passage.slice(0, position);
    if (!publication.test(before)) return { date, approximate: uncertain.test(before) };
  }
  return null;
}
