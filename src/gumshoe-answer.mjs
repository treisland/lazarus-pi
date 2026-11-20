import { inlineParts } from './notebook.mjs';

function appendInline(host, text) {
  for (const part of inlineParts(text)) {
    if (part.kind === 'text') host.append(document.createTextNode(part.text));
    else if (part.kind === 'link') host.append(document.createTextNode(part.text || part.id));
    else {
      const span = document.createElement(part.kind);
      span.textContent = part.text;
      host.append(span);
    }
  }
}

const listPattern = /^\s*(?:([-+*])|(\d{1,4})[.)])\s+(.+)$/;
const separator = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;
const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());

// Interpret a small Markdown dialect as DOM text so model output has no HTML execution path.
export function renderGumshoeAnswer(host, text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const fragment = document.createDocumentFragment();
  let list = null, paragraph = null;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line.trim()) { list = paragraph = null; continue; }
    if (/^\s*```/.test(line)) {
      list = paragraph = null;
      const code = document.createElement('code'), pre = document.createElement('pre');
      const contents = [];
      while (index + 1 < lines.length && !/^\s*```\s*$/.test(lines[index + 1])) contents.push(lines[++index]);
      if (index + 1 < lines.length) index++;
      code.textContent = contents.join('\n');
      pre.append(code);
      fragment.append(pre);
      continue;
    }
    if (line.includes('|') && separator.test(lines[index + 1] || '')) {
      list = paragraph = null;
      const table = document.createElement('table'), wrapper = document.createElement('div');
      wrapper.className = 'gumshoe-answer-table';
      const headers = cells(line);
      const row = table.createTHead().insertRow();
      for (const header of headers) {
        const cell = document.createElement('th');
        cell.scope = 'col';
        appendInline(cell, header);
        row.append(cell);
      }
      const body = table.createTBody();
      index++;
      while (lines[index + 1]?.includes('|') && lines[index + 1].trim()) {
        const values = cells(lines[++index]);
        const row = body.insertRow();
        headers.forEach((_header, index) => appendInline(row.insertCell(), values[index] || ''));
      }
      wrapper.append(table);
      fragment.append(wrapper);
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);
    const bullet = listPattern.exec(line);
    if (heading || quote) {
      list = paragraph = null;
      const block = document.createElement(heading ? 'h' + Math.min(6, 3 + heading[1].length) : 'blockquote');
      appendInline(block, heading ? heading[2] : quote[1]);
      fragment.append(block);
    } else if (bullet) {
      paragraph = null;
      const tag = bullet[2] ? 'OL' : 'UL';
      if (list?.tagName !== tag) { list = document.createElement(tag); fragment.append(list); if (bullet[2]) list.start = Number(bullet[2]); }
      const entry = document.createElement('li');
      appendInline(entry, bullet[3]);
      list.append(entry);
    } else {
      list = null;
      if (!paragraph) { paragraph = document.createElement('p'); fragment.append(paragraph); }
      else paragraph.append(document.createElement('br'));
      appendInline(paragraph, line);
    }
  }
  host.replaceChildren(fragment);
}
