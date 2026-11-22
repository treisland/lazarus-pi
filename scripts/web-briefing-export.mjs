import { briefingSaveOptions, maxBriefingClips, maxBriefingClipBytes, offlineBriefingHTML, prepareBriefingAudio,
  prepareBriefingSoundtrack, readBriefingExportRequest, verifyNarrationClips } from '../electron/watson-briefing-export.mjs';
import soundtrackFiles from '../electron/watson-soundtrack.cjs';

const { validMp3 } = soundtrackFiles;
const maxSoundtrackBytes = 25 * 1024 * 1024;
const maxVoiceBytes = 8 * 1024 * 1024;
export const maxBriefingRequestBytes = 76 * 1024 * 1024;
const voiceId = /^[A-Za-z0-9_-]{1,80}$/;
const placeholderToken = '00000000-0000-0000-0000-000000000000';
const mimes = {html:'text/html', mp3:'audio/mpeg', vtt:'text/vtt'};

function only(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).every(key => keys.includes(key));
}

function readMP3(data, limit) {
  if (typeof data !== 'string' || !data.length || data.length % 4 || data.length > Math.ceil(limit / 3) * 4) {
    throw Error('Invalid briefing audio.');
  }
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length > limit || bytes.toString('base64') !== data || !validMp3(bytes)) {
    throw Error('Invalid briefing MP3.');
  }
  return bytes;
}

export function readWebBriefingExport(raw) {
  const input = raw?.input;
  if (!only(raw, ['input']) || !only(input, ['caseId', 'briefing', 'format', 'clips', 'soundtrack'])
    || (input.clips !== undefined && (!Array.isArray(input.clips) || input.clips.length > maxBriefingClips))) {
    throw Error('Invalid briefing download request.');
  }
  const {caseId, briefing, format} = readBriefingExportRequest({
    caseId:input.caseId,
    briefing:input.briefing,
    format:input.format,
    voiceTokens:input.clips?.map(() => placeholderToken),
    includeSoundtrack:input.soundtrack !== undefined,
  });
  let remaining = maxBriefingClipBytes;
  const clips = input.clips?.map(clip => {
    if (!only(clip, ['caseId', 'voice', 'text', 'audio']) || clip.caseId !== caseId
      || typeof clip.voice !== 'string' || !voiceId.test(clip.voice)
      || typeof clip.text !== 'string' || !clip.text.trim() || clip.text.length > 5000) {
      throw Error('Narration is no longer ready. Play the complete briefing again.');
    }
    const bytes = readMP3(clip.audio, Math.min(maxVoiceBytes, remaining));
    remaining -= bytes.length;
    return {bytes, voice:clip.voice, text:clip.text};
  });
  if (clips) verifyNarrationClips(briefing, clips);
  const soundtrack = input.soundtrack === undefined ? undefined : readMP3(input.soundtrack, maxSoundtrackBytes);
  return {briefing, format, clips, soundtrack};
}

export async function renderWebBriefingExport({briefing, format, clips, soundtrack}, signal) {
  const narration = clips && await prepareBriefingAudio(briefing, clips, {signal, mp3:format !== 'vtt'});
  const music = soundtrack && await prepareBriefingSoundtrack(soundtrack, signal);
  signal.throwIfAborted();
  const output = format === 'mp3' ? narration.audio : format === 'vtt' ? narration.captions
    : offlineBriefingHTML(briefing, narration, music);
  return {filename:briefingSaveOptions(briefing, format).defaultPath, mime:mimes[format],
    data:(Buffer.isBuffer(output) ? output : Buffer.from(output)).toString('base64')};
}
