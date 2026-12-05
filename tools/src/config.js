// Settings for the developer CLI tools (the app itself runs entirely in the browser).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const TOOLS_ROOT = path.resolve(here, '..');

// Load tools/.env when present (real env vars win).
try {
  process.loadEnvFile(path.join(TOOLS_ROOT, '.env'));
} catch {
  /* no file */
}

const num = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const bool = (value, fallback) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

export const config = {
  // Captures and other runtime output.
  dataDir: path.resolve(process.env.DATA_DIR || path.join(TOOLS_ROOT, 'data')),

  // Media limits
  maxSeconds: num(process.env.MAX_SECONDS, 25),
  maxStickerKb: num(process.env.MAX_STICKER_KB, 500), // 1 KB = 1000 bytes

  // embedded | audio-sticker | associated | voice-note | sticker-only (see README)
  audioMode: process.env.AUDIO_MODE || 'embedded',
  audioAssociationType: num(process.env.AUDIO_ASSOCIATION_TYPE, 11), // "associated" mode only
  audioPtt: bool(process.env.AUDIO_PTT, true),
};
