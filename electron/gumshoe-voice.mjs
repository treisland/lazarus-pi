const maxAudioBytes = 8 * 1024 * 1024;
const baseURL = 'https://api.elevenlabs.io';
const voiceId = /^[A-Za-z0-9_-]{1,80}$/;
const sample = 'Both accounts cite the same advisory. I would look for an independent source before treating that date as confirmed.';

async function request(path, key, options = {}) {
  if (!key) throw new Error('Save an ElevenLabs API key first.');
  const timeout = AbortSignal.timeout(45000);
  const response = await fetch(baseURL + path, {
    ...options, redirect: 'error', signal: options.signal ? AbortSignal.any([options.signal,timeout]) : timeout,
    headers: { 'xi-api-key': key, ...options.headers },
  });
  if (!response.ok) throw new Error('ElevenLabs could not complete the request. Check the voice and API key.');
  return response;
}

async function readBytes(response, limit) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('ElevenLabs returned an empty response.');
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error('ElevenLabs returned a response that exceeds the size limit.');
      chunks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  return Buffer.concat(chunks);
}

export async function listGumshoeVoices(key, signal) {
  const response = await request('/v2/voices?page_size=50', key, { signal, headers: { Accept: 'application/json' } });
  const result = JSON.parse((await readBytes(response, 1024 * 1024)).toString('utf8'));
  return (Array.isArray(result.voices) ? result.voices : []).slice(0, 50)
    .filter(voice => typeof voice.voice_id === 'string' && voiceId.test(voice.voice_id) && typeof voice.name === 'string')
    .map(voice => ({ id: voice.voice_id, name: voice.name.slice(0, 100) }));
}

export async function generateGumshoeSpeech(key, input, signal) {
  const { spokenGumshoeText } = await import('../src/gumshoe-voice-model.mjs');
  if (typeof input?.voice !== 'string' || !voiceId.test(input.voice)) throw new Error('Choose an ElevenLabs voice.');
  if (!input.preview && (typeof input.text !== 'string' || input.text.length > 5000)) throw new Error('This answer exceeds the voice limit.');
  const text = input.preview ? sample : spokenGumshoeText(input.text);
  if (!text.trim()) throw new Error('There is no speakable text in this answer.');
  const response = await request('/v1/text-to-speech/' + input.voice + '?output_format=mp3_44100_128', key, {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2' }),
  });
  if (!response.headers.get('content-type')?.startsWith('audio/')) throw new Error('ElevenLabs did not return audio.');
  const bytes = await readBytes(response, maxAudioBytes);
  if (!bytes.length) throw new Error('ElevenLabs returned an empty audio clip.');
  return { bytes, text };
}
