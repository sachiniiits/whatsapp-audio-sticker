// Browser-side helpers for the sticker editor: filmstrip frames and audio waveforms.
// These only read the files locally; nothing is uploaded.

const waitFor = (el, event) =>
  new Promise((resolve, reject) => {
    const ok = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error(`${event} failed`));
    };
    const cleanup = () => {
      el.removeEventListener(event, ok);
      el.removeEventListener('error', fail);
    };
    el.addEventListener(event, ok, { once: true });
    el.addEventListener('error', fail, { once: true });
  });

/**
 * Grab `count` evenly spaced frames from a video URL as small JPEG data URLs.
 * onFrame(index, dataUrl) is called as each one is ready, so the strip fills in progressively.
 */
export async function extractFrames(url, { count = 10, height = 56, onFrame, signal } = {}) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  await waitFor(video, 'loadedmetadata');
  const { duration, videoWidth, videoHeight } = video;
  if (!duration || !videoWidth) return [];
  const width = Math.round((videoWidth / videoHeight) * height);
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  const frames = [];
  for (let i = 0; i < count; i++) {
    if (signal?.aborted) break;
    const t = Math.min(duration - 0.05, ((i + 0.5) / count) * duration);
    video.currentTime = Math.max(0, t);
    await waitFor(video, 'seeked');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
    frames.push(dataUrl);
    onFrame?.(i, dataUrl);
  }
  video.removeAttribute('src');
  video.load();
  return frames;
}

/**
 * Decode an audio file and return { duration, peaks } (peaks: `bars` values 0..1).
 * Falls back to { duration, peaks: null } when the browser can't decode the format.
 */
export async function analyzeAudio(file, bars = 120) {
  const url = URL.createObjectURL(file);
  try {
    let peaks = null;
    let duration = 0;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
      ctx.close?.();
      duration = buffer.duration;
      const data = buffer.getChannelData(0);
      const block = Math.max(1, Math.floor(data.length / bars));
      const raw = [];
      for (let b = 0; b < bars; b++) {
        let peak = 0;
        for (let i = b * block; i < Math.min(data.length, (b + 1) * block); i += 8) peak = Math.max(peak, Math.abs(data[i]));
        raw.push(peak);
      }
      const max = Math.max(...raw) || 1;
      peaks = raw.map((p) => p / max);
    } catch {
      // Not decodable here: still get the duration from an <audio> element.
      const audio = new Audio();
      audio.preload = 'metadata';
      audio.src = url;
      await waitFor(audio, 'loadedmetadata');
      duration = audio.duration;
    }
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('Could not read that audio file.');
    return { duration, peaks };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const formatTime = (t) => {
  const s = Math.max(0, t);
  const m = Math.floor(s / 60);
  const rest = (s - m * 60).toFixed(1).padStart(4, '0');
  return `${m}:${rest}`;
};
