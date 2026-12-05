import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { config } from './config.js';

const require = createRequire(import.meta.url);

function resolveBinary(envName, loader) {
  if (process.env[envName]) return process.env[envName];
  try {
    return loader();
  } catch {
    return envName === 'FFMPEG_PATH' ? 'ffmpeg' : 'ffprobe';
  }
}

export const FFMPEG = resolveBinary('FFMPEG_PATH', () => require('ffmpeg-static'));
export const FFPROBE = resolveBinary('FFPROBE_PATH', () => require('ffprobe-static').path);

// Tried in order until the sticker fits under the size limit.
// Lower fps = fewer frames, lower q = stronger compression.
export const ENCODE_LADDER = [
  { fps: 15, quality: 70 },
  { fps: 12, quality: 60 },
  { fps: 10, quality: 50 },
  { fps: 8, quality: 40 },
  { fps: 6, quality: 30 },
];

export class MediaError extends Error {
  constructor(message, { status = 422 } = {}) {
    super(message);
    this.status = status;
  }
}

function run(bin, args, { onProgressLine } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => {
      const text = d.toString();
      stdout += text;
      if (onProgressLine) text.split(/\r?\n/).forEach((line) => line && onProgressLine(line));
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString();
      if (stderr.length > 64_000) stderr = stderr.slice(-32_000);
    });
    child.on('error', (err) => reject(new MediaError(`Could not start ${path.basename(bin)}: ${err.message}`, { status: 500 })));
    child.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new MediaError(`${path.basename(bin)} exited with code ${code}: ${stderr.trim().split('\n').slice(-3).join(' | ')}`, { status: 500 }));
    });
  });
}

/** Read duration and stream info from a video file. */
export async function probe(file) {
  let out;
  try {
    out = await run(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]);
  } catch {
    throw new MediaError('That file could not be read as a video. Try an MP4, MOV or WebM.');
  }
  const info = JSON.parse(out.stdout || '{}');
  const streams = info.streams || [];
  const video = streams.find((s) => s.codec_type === 'video');
  const audio = streams.find((s) => s.codec_type === 'audio');
  if (!video) throw new MediaError('No video track found in that file.');
  const duration = Number(info.format?.duration) || Number(video.duration) || 0;
  return {
    duration,
    width: video.width,
    height: video.height,
    hasAudio: Boolean(audio),
  };
}

function stickerFilter(fps) {
  // Fit inside 512x512 without stretching, then pad with transparent pixels.
  return [
    `fps=${fps}`,
    'scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos',
    'format=rgba',
    'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0',
  ].join(',');
}

function progressParser(duration, onFraction) {
  return (line) => {
    const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
    if (m && duration > 0) onFraction(Math.min(1, Number(m[1]) / 1e6 / duration));
  };
}

/** Encode one animated WebP attempt. Returns the output size in bytes. */
export async function encodeWebp(input, output, { fps, quality, seconds, onFraction }) {
  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-t', String(seconds),
    '-i', input,
    '-vf', stickerFilter(fps),
    '-an',
    '-c:v', 'libwebp_anim',
    '-lossless', '0',
    '-q:v', String(quality),
    '-compression_level', '6',
    '-loop', '0',
    '-preset', 'default',
    '-fps_mode', 'passthrough',
    '-progress', 'pipe:1', '-nostats',
    output,
  ];
  await run(FFMPEG, args, { onProgressLine: onFraction ? progressParser(seconds, onFraction) : undefined });
  const { size } = await fs.stat(output);
  return size;
}

/** Extract mono Opus/OGG audio (the format WhatsApp uses for voice notes). */
export async function encodeAudio(input, output, { seconds }) {
  await run(FFMPEG, [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-t', String(seconds),
    '-i', input,
    '-vn',
    '-ac', '1',
    '-ar', '48000',
    '-c:a', 'libopus',
    '-b:a', '48k',
    '-application', 'voip',
    '-avoid_negative_ts', 'make_zero',
    output,
  ]);
  const { size } = await fs.stat(output);
  return size;
}

/** 64-bar waveform (0-100) like WhatsApp voice notes, computed from the audio file. */
export async function computeWaveform(audioFile, bars = 64) {
  const pcm = await new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-i', audioFile, '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1'], { windowsHide: true });
    const chunks = [];
    child.stdout.on('data', (d) => chunks.push(d));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error(`ffmpeg exited ${code}`))));
  });
  const samples = Math.floor(pcm.length / 2);
  if (samples === 0) return new Uint8Array(bars);
  const block = Math.max(1, Math.floor(samples / bars));
  const levels = [];
  for (let b = 0; b < bars; b++) {
    let sum = 0;
    let count = 0;
    for (let i = b * block; i < Math.min(samples, (b + 1) * block); i++) {
      sum += Math.abs(pcm.readInt16LE(i * 2));
      count++;
    }
    levels.push(count ? sum / count : 0);
  }
  const peak = Math.max(...levels) || 1;
  return Uint8Array.from(levels.map((l) => Math.round((l / peak) * 100)));
}

/**
 * Full pipeline: video file -> { webp, audio | null, seconds, fps, quality }.
 * onProgress(stage, percent, message) is called as work advances (percent 0-100 of this pipeline).
 */
export async function convertToSoundSticker(input, workDir, { onProgress = () => {}, maxSeconds = config.maxSeconds, maxBytes = config.maxStickerKb * 1000 } = {}) {
  await fs.mkdir(workDir, { recursive: true });
  onProgress('probe', 2, 'Reading your video…');
  const info = await probe(input);
  if (info.duration <= 0.2) throw new MediaError('That video is too short.');
  const seconds = Math.min(info.duration, maxSeconds);
  const roundedSeconds = Math.round(seconds * 100) / 100;

  let audioPath = null;
  let audioBytes = 0;
  if (info.hasAudio) {
    onProgress('audio', 6, 'Extracting the sound…');
    audioPath = path.join(workDir, 'audio.ogg');
    try {
      audioBytes = await encodeAudio(input, audioPath, { seconds: roundedSeconds });
    } catch {
      audioPath = null;
    }
  }

  const webpPath = path.join(workDir, 'sticker.webp');
  const attempts = [];
  for (let i = 0; i < ENCODE_LADDER.length; i++) {
    const step = ENCODE_LADDER[i];
    const base = 10 + (i / ENCODE_LADDER.length) * 85;
    const span = 85 / ENCODE_LADDER.length;
    onProgress('encode', Math.round(base), i === 0 ? 'Animating your sticker…' : `Squeezing it under ${config.maxStickerKb} KB (${step.fps} fps)…`);
    const size = await encodeWebp(input, webpPath, {
      ...step,
      seconds: roundedSeconds,
      onFraction: (f) => onProgress('encode', Math.round(base + f * span), null),
    });
    attempts.push({ ...step, bytes: size });
    if (size <= maxBytes) {
      onProgress('encode', 95, 'Sticker ready.');
      return {
        webpPath,
        audioPath,
        audioBytes,
        stickerBytes: size,
        seconds: roundedSeconds,
        sourceSeconds: info.duration,
        trimmed: info.duration > maxSeconds,
        hasAudio: Boolean(audioPath),
        fps: step.fps,
        quality: step.quality,
        attempts,
      };
    }
  }
  const smallest = Math.min(...attempts.map((a) => a.bytes));
  throw new MediaError(
    `Even at the lowest setting the sticker is ${Math.round(smallest / 1000)} KB, over WhatsApp's ${config.maxStickerKb} KB limit. Try a shorter clip or one with less movement.`,
  );
}
