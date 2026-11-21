export function briefingCaptionCues(text, duration) {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const words = text.trim().split(/\s+/).filter(Boolean);
  const chunks = [];
  let line = '';
  for (const word of words) {
    if (line && line.length + word.length + 1 > 72) {
      chunks.push(line);
      line = '';
    }
    line += (line ? ' ' : '') + word;
  }
  if (line) chunks.push(line);
  const total = chunks.reduce((length, chunk) => length + chunk.length, 0);
  let elapsed = 0;
  return chunks.map(chunk => {
    const start = duration * elapsed / total;
    elapsed += chunk.length;
    return { start, end: duration * elapsed / total, text: chunk };
  });
}
