import { createHash } from 'node:crypto';
import { mkdtemp, open, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import media from '../electron/presentation-media.cjs';

export const maxMediaUploadBytes = 50 * 1024 * 1024;
const inputExtensions = {
  audio: new Set(['.wav', '.mp3', '.ogg', '.m4a', '.webm']),
  video: new Set(['.mp4', '.mov', '.mkv', '.webm']),
};

class MediaRequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function mediaRequest(headers) {
  if (headers['content-type'] !== 'application/octet-stream') {
    throw new MediaRequestError(415, 'Upload one approved media source as application/octet-stream.');
  }
  const kind = headers['x-lazarus-media-kind'];
  const extension = headers['x-lazarus-media-extension'];
  const expectedHash = headers['x-lazarus-media-hash'];
  const startValue = headers['x-lazarus-media-start'];
  const endValue = headers['x-lazarus-media-end'];
  const time = /^(?:0|[1-9][0-9]{0,7})(?:\.[0-9]{1,17})?(?:e-?[0-9]{1,3})?$/i;
  const start = typeof startValue === 'string' && time.test(startValue) ? Number(startValue) : NaN;
  const end = typeof endValue === 'string' && time.test(endValue) ? Number(endValue) : NaN;
  if (!(kind === 'audio' || kind === 'video') || !inputExtensions[kind].has(extension) ||
      typeof expectedHash !== 'string' || !/^[a-f0-9]{64}$/.test(expectedHash) ||
      !Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 300) {
    throw new MediaRequestError(400, 'Choose an approved audio or video source and a range of up to five minutes.');
  }
  if (Number(headers['content-length']) > maxMediaUploadBytes) {
    throw new MediaRequestError(413, 'Media exceeds the 50 MiB source limit.');
  }
  return {kind, extension, expectedHash, start, end};
}

async function writeUpload(request, file, {expectedHash, signal}) {
  const stream = await open(file, 'wx', 0o600);
  const digest = createHash('sha256');
  let bytes = 0;
  const cancel = () => request.destroy();
  signal.addEventListener('abort', cancel, {once:true});
  try {
    signal.throwIfAborted();
    for await (const chunk of request.iterator({destroyOnReturn:false})) {
      signal.throwIfAborted();
      bytes += chunk.length;
      if (bytes > maxMediaUploadBytes) throw new MediaRequestError(413, 'Media exceeds the 50 MiB source limit.');
      digest.update(chunk);
      await stream.writeFile(chunk);
    }
    if (!bytes || digest.digest('hex') !== expectedHash) {
      throw new MediaRequestError(400, 'The source has changed. Review and approve the media again.');
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    await stream.close();
  }
}

export function createWebAudienceMedia({tempRoot = tmpdir(), render = media.renderApprovedMediaRaw, executable} = {}) {
  let active = 0, starts = [];
  return async function prepare(request, response) {
    let options;
    try {
      options = mediaRequest(request.headers);
      starts = starts.filter(time => Date.now() - time < 60000);
      if (active >= 2 || starts.length >= 20) throw new MediaRequestError(429, 'Media preparation is busy. Try again shortly.');
    } catch (error) {
      response.writeHead(error.status, {'Cache-Control':'no-store','Content-Type':'application/json','Connection':'close'});
      response.end(JSON.stringify({error:error.message}));
      return;
    }

    const cancel = new AbortController();
    const disconnect = () => cancel.abort();
    const deadline = AbortSignal.timeout(120000);
    const signal = AbortSignal.any([cancel.signal, deadline]);
    response.once('close', disconnect);
    if (response.destroyed) disconnect();
    let directory;
    active++;
    starts.push(Date.now());
    try {
      signal.throwIfAborted();
      directory = await mkdtemp(join(tempRoot, 'lazarus-audience-'));
      const file = join(directory, 'source' + options.extension);
      await writeUpload(request, file, {...options, signal});
      const output = await render({...options, file, tempRoot:directory, executable, signal});
      signal.throwIfAborted();
      const expected = options.kind === 'audio' ? 'audio/wav' : 'video/webm';
      const header = 'data:' + expected + ';base64,';
      if (output.mime !== expected || !output.data.startsWith(header) ||
          !Number.isFinite(output.end) || output.end <= 0 || output.end > 300) throw Error('Invalid media preparation result.');
      const bytes = Buffer.from(output.data.slice(header.length), 'base64');
      if (!bytes.length || bytes.length >= 60 * 1024 * 1024) throw Error('Invalid prepared media size.');
      await rm(directory, {recursive:true, force:true});
      directory = undefined;
      signal.throwIfAborted();
      response.writeHead(200, {
        'Cache-Control':'no-store','Content-Type':expected,'Content-Length':String(bytes.length),
        'X-Lazarus-Media-Duration':String(output.end), 'X-Content-Type-Options':'nosniff',
      });
      response.end(bytes);
    } catch (error) {
      if (cancel.signal.aborted || response.destroyed) return;
      const status = error instanceof MediaRequestError ? error.status : deadline.aborted ? 504 : 502;
      const message = error instanceof MediaRequestError ? error.message
        : deadline.aborted ? 'Media preparation timed out.' : 'The media could not be prepared. Choose a supported file, or check the server media renderer.';
      if (directory) {
        try { await rm(directory, {recursive:true, force:true, maxRetries:3}); directory = undefined; }
        catch {}
      }
      if (response.destroyed) return;
      response.writeHead(status, {'Cache-Control':'no-store','Content-Type':'application/json','Connection':'close'});
      response.end(JSON.stringify({error:message}));
    } finally {
      response.off('close', disconnect);
      if (directory) await rm(directory, {recursive:true, force:true, maxRetries:3}).catch(() => {});
      active--;
    }
  };
}
