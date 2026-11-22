const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { atomicWrite } = require('./storage.cjs');
const { mediaResponse } = require('./local-media.cjs');

const MAX_BYTES = 25 * 1024 * 1024;
const identity = /^[a-f0-9-]{36}$/;

function validMp3(bytes) {
  let offset = 0;
  if (bytes.length >= 10 && bytes.toString('ascii', 0, 3) === 'ID3') {
    const size = bytes.subarray(6, 10);
    if (size.some(byte => byte > 127)) return false;
    offset = 10 + size.reduce((total, byte) => total * 128 + byte, 0) + (bytes[3] === 4 && (bytes[5] & 16) ? 10 : 0);
  }
  const [first, second, third] = bytes.subarray(offset, offset + 3);
  return offset + 4 <= bytes.length && first === 255 && (second & 224) === 224
    && (second & 24) !== 8 && (second & 6) === 2 && (third & 240) > 0 && (third & 240) < 240
    && (third & 12) !== 12;
}

async function readTrack(file) {
  const input = await fs.open(file, 'r');
  try {
    const stat = await input.stat();
    if (!stat.isFile() || stat.size > MAX_BYTES || stat.size < 4) throw Error('Choose an MP3 up to 25 MB.');
    const bytes = Buffer.alloc(stat.size);
    let used = 0;
    while (used < bytes.length) {
      const { bytesRead } = await input.read(bytes, used, bytes.length - used, used);
      if (!bytesRead) throw Error('The selected soundtrack changed while it was being read.');
      used += bytesRead;
    }
    if ((await input.stat()).size !== stat.size) throw Error('The selected soundtrack changed while it was being read.');
    if (!validMp3(bytes)) throw Error('The selected file is not a readable MP3.');
    return bytes;
  } finally { await input.close(); }
}

function watsonSoundtrack(profile) {
  const descriptor = path.join(profile, 'watson-soundtrack.json');
  const fileFor = id => path.join(profile, 'watson-soundtrack-' + id + '.mp3');
  let pending = Promise.resolve();
  function enqueue(action) {
    const result = pending.then(action);
    pending = result.catch(() => {});
    return result;
  }
  async function entry() {
    try {
      const stat = await fs.lstat(descriptor);
      if (!stat.isFile() || stat.size > 4096) return null;
      const data = JSON.parse(await fs.readFile(descriptor, 'utf8'));
      if (typeof data.id !== 'string' || !identity.test(data.id) || typeof data.name !== 'string' || data.name.length > 255) return null;
      const file = fileFor(data.id);
      const audio = await fs.lstat(file);
      return audio.isFile() && audio.size > 0 && audio.size <= MAX_BYTES ? { ...data, file } : null;
    } catch { return null; }
  }
  const describe = data => data && { name: data.name, url: 'holmes-media://watson-soundtrack/' + data.id };
  return {
    get: () => enqueue(async () => describe(await entry())),
    set: selected => enqueue(async () => {
      if (path.extname(selected).toLowerCase() !== '.mp3') throw Error('Choose an MP3 soundtrack.');
      const bytes = await readTrack(selected);
      const previous = await entry();
      const data = { id: randomUUID(), name: path.basename(selected).slice(0, 255) };
      const destination = fileFor(data.id);
      await atomicWrite(destination, bytes);
      try { await atomicWrite(descriptor, JSON.stringify(data)); }
      catch (error) { await fs.unlink(destination).catch(() => {}); throw error; }
      if (previous) await fs.unlink(previous.file).catch(() => {});
      return describe(data);
    }),
    remove: () => enqueue(async () => {
      const previous = await entry();
      await fs.unlink(descriptor).catch(error => { if (error.code !== 'ENOENT') throw error; });
      if (previous) await fs.unlink(previous.file).catch(() => {});
      return null;
    }),
    stream: (request, id) => enqueue(async () => {
      const current = await entry();
      if (!current || current.id !== id) return new Response(null, { status: 404 });
      return mediaResponse(request, current.file, 'audio/mpeg');
    }),
    readForExport: expectedURL => enqueue(async () => {
      const current = await entry();
      if (!current) throw Error('Choose a soundtrack in Watson settings before including it.');
      if (expectedURL !== describe(current).url) throw Error('The selected soundtrack changed. Reopen the download and try again.');
      return readTrack(current.file);
    }),
  };
}

module.exports = { watsonSoundtrack, validMp3 };
