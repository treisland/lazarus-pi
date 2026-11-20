function wrappedLines(text, columns) {
  return String(text || '').split(/\r?\n/).reduce((total, paragraph) => {
    let length = 0, lines = 1;
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const size = [...word].reduce((width, character) => width + (/[^\u0000-\u00ff]|[MW@%]/u.test(character) ? 1.7 : 1), 0);
      if (length && length + size + 1 > columns) { lines++; length = 0; }
      if (size > columns) { lines += Math.ceil(size / columns) - 1; length = size % columns || columns; }
      else length += size + (length ? 1 : 0);
    }
    return total + lines;
  }, 0);
}

export function generatedCardSize({ type, title, text, attributes = {} }) {
  const quote = type === 'quote';
  const length = text?.length || 0;
  const width = Math.min(520, Math.max(260, Math.ceil((235 + Math.sqrt(length) * (quote ? 9 : 7)) / 10) * 10));
  const heading = wrappedLines(title, (width - 40) / 10) * 24;
  const body = wrappedLines(text, (width - 40) / (quote ? 11 : 7.8)) * (quote ? 29 : 21);
  const profile = type === 'person' ? 95 + wrappedLines(attributes.role, (width - 95) / 8) * 16 : 0;
  const date = type === 'event' ? 65 : 0;
  return { width, height: Math.min(1200, Math.max(210, Math.ceil(112 + heading + body + profile + date))) };
}
