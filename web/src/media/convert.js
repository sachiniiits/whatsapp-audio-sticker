// Video -> animated WebP sticker + Opus audio, entirely on this device with ffmpeg.wasm.
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';

export const MAX_SECONDS = 25;
export const MAX_STICKER_BYTES = 500 * 1000;

// Tried in order until the sticker fits. Lower fps = fewer frames, lower q = more compression.
export const ENCODE_LADDER = [
  { fps: 15, quality: 70 },
  { fps: 12, quality: 60 },
  { fps: 10, quality: 50 },
  { fps: 8, quality: 40 },
  { fps: 6, quality: 30 },
];

export class MediaError extends Error {}

let loading = null;
let ffmpeg = null;
let logSink = null;

/** Load ffmpeg.wasm once (about 32 MB the first time, then cached by the browser). */
export function loadConverter(onDownload = () => {}) {
  if (!loading) {
    loading = (async () => {
      const instance = new FFmpeg();
      instance.on('log', ({ message }) => logSink?.(message));
      let lastPercent = -1;
      const wasm = await toBlobURL(wasmURL, 'application/wasm', true, ({ received, total }) => {
        const percent = total > 0 ? Math.floor((received / total) * 100) : -1;
        if (percent > lastPercent) {
          lastPercent = percent;
          onDownload(percent / 100);
        }
      });
      await instance.load({ coreURL: await toBlobURL(coreURL, 'text/javascript'), wasmURL: wasm });
      ffmpeg = instance;
      return instance;
    })().catch((err) => {
      loading = null;
      throw err;
    });
  }
  return loading;
}

async function run(args, onFraction) {
  const onProgress = ({ progress }) => onFraction?.(Math.max(0, Math.min(1, progress)));
  if (onFraction) ffmpeg.on('progress', onProgress);
  try {
    return await ffmpeg.exec(args);
  } finally {
    if (onFraction) ffmpeg.off('progress', onProgress);
  }
}

async function probe(input) {
  const lines = [];
  logSink = (line) => lines.push(line);
  try {
    await ffmpeg.exec(['-hide_banner', '-i', input]); // exits non-zero (no output), but logs stream info
  } finally {
    logSink = null;
  }
  const text = lines.join('\n');
  const d = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(text);
  const duration = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : 0;
  return { duration, hasVideo: /Stream #.*Video:/.test(text), hasAudio: /Stream #.*Audio:/.test(text) };
}

async function remove(...names) {
  for (const n of names) await ffmpeg.deleteFile(n).catch(() => {});
}

function waveformFromPcm(pcm, bars = 64) {
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 2));
  if (!samples.length) return new Uint8Array(bars);
  const block = Math.max(1, Math.floor(samples.length / bars));
  const levels = [];
  for (let b = 0; b < bars; b++) {
    let sum = 0;
    let n = 0;
    for (let i = b * block; i < Math.min(samples.length, (b + 1) * block); i++, n++) sum += Math.abs(samples[i]);
    levels.push(n ? sum / n : 0);
  }
  const peak = Math.max(...levels) || 1;
  return Uint8Array.from(levels.map((l) => Math.round((l / peak) * 100)));
}

/**
 * file -> { webp, audio | null, waveform, seconds, fps, trimmed, hasAudio }
 * onProgress(percent 0-100, message | null)
 */
export async function convertToSoundSticker(file, { onProgress = () => {} } = {}) {
  onProgress(1, 'Loading the converter…');
  await loadConverter((f) => onProgress(Math.round(1 + f * 14), `Downloading the converter, one time only (${Math.round(f * 100)}%)…`));

  const ext = (/\.[a-z0-9]{1,5}$/i.exec(file.name)?.[0] || '.mp4').toLowerCase();
  const input = `input${ext}`;
  await ffmpeg.writeFile(input, new Uint8Array(await file.arrayBuffer()));
  try {
    onProgress(16, 'Reading your video…');
    const info = await probe(input);
    if (!info.hasVideo) throw new MediaError('No video track found in that file.');
    if (info.duration && info.duration < 0.2) throw new MediaError('That video is too short.');
    const seconds = Math.round(Math.min(info.duration || MAX_SECONDS, MAX_SECONDS) * 100) / 100;

    // 1. Shrink once to a small 15 fps intermediate so each ladder attempt decodes cheaply.
    onProgress(18, 'Preparing frames…');
    const prepCode = await run(
      ['-t', String(seconds), '-i', input, '-an',
        '-vf', 'fps=15,scale=512:512:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=bicubic',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '14', '-pix_fmt', 'yuv420p', 'mid.mp4'],
      (f) => onProgress(Math.round(18 + f * 22), null),
    );
    if (prepCode !== 0) throw new MediaError('That video could not be decoded. Try an MP4, MOV or WebM file.');

    // 2. Sound: mono Opus, the same format WhatsApp voice notes use, plus a 64-bar waveform.
    let audio = null;
    let waveform;
    if (info.hasAudio) {
      onProgress(41, 'Extracting the sound…');
      const code = await run(['-t', String(seconds), '-i', input, '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '48k', '-application', 'voip', 'audio.ogg']);
      if (code === 0) {
        audio = await ffmpeg.readFile('audio.ogg');
        if (await run(['-i', 'audio.ogg', '-ac', '1', '-ar', '8000', '-f', 's16le', 'wave.pcm']) === 0) {
          waveform = waveformFromPcm(await ffmpeg.readFile('wave.pcm'));
        }
      }
    }

    // 3. Animated WebP, walking down the ladder until it fits under 500 KB.
    const attempts = [];
    for (let i = 0; i < ENCODE_LADDER.length; i++) {
      const step = ENCODE_LADDER[i];
      // Skip steps that the last attempt says can't possibly fit (saves slow encodes).
      const last = attempts.at(-1);
      if (last && i < ENCODE_LADDER.length - 1 && (last.bytes * step.fps) / last.fps > MAX_STICKER_BYTES * 1.6) {
        attempts.push({ ...step, bytes: Infinity, skipped: true });
        continue;
      }
      const base = 45 + (i / ENCODE_LADDER.length) * 53;
      onProgress(Math.round(base), i === 0 ? 'Animating your sticker…' : `Squeezing it under 500 KB (${step.fps} fps)…`);
      const code = await run(
        ['-i', 'mid.mp4', '-an',
          '-vf', `fps=${step.fps},format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0`,
          '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', String(step.quality), '-compression_level', '4',
          '-loop', '0', '-preset', 'default', 'sticker.webp'],
        (f) => onProgress(Math.round(base + f * (53 / ENCODE_LADDER.length)), null),
      );
      if (code !== 0) throw new MediaError('Encoding the sticker failed.');
      const webp = await ffmpeg.readFile('sticker.webp');
      attempts.push({ ...step, bytes: webp.byteLength });
      if (webp.byteLength <= MAX_STICKER_BYTES) {
        onProgress(98, 'Sticker ready.');
        return { webp, audio, waveform, seconds, fps: step.fps, trimmed: info.duration > MAX_SECONDS, hasAudio: Boolean(audio), attempts };
      }
    }
    const smallest = Math.min(...attempts.map((a) => a.bytes));
    throw new MediaError(`Even at the lowest setting the sticker is ${Math.round(smallest / 1000)} KB, over WhatsApp's 500 KB limit. Try a shorter clip or one with less movement.`);
  } finally {
    await remove(input, 'mid.mp4', 'audio.ogg', 'wave.pcm', 'sticker.webp');
  }
}
