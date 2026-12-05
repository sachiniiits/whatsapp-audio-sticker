import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, '..');

// Load .env from the repo root or server/ when present (real env vars win).
for (const file of [path.join(SERVER_ROOT, '.env'), path.join(SERVER_ROOT, '..', '.env')]) {
  try {
    process.loadEnvFile(file);
  } catch {
    /* no file */
  }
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
  port: num(process.env.PORT, 3001),
  host: process.env.HOST || '0.0.0.0',

  // Optional password gate. Empty = open studio (anyone with the URL can link their own WhatsApp).
  studioPassword: process.env.STUDIO_PASSWORD || '',
  cookieSecret: process.env.COOKIE_SECRET || 'change-me-in-production',
  secureCookies: bool(process.env.SECURE_COOKIES, false),

  // Where runtime data lives (stats, optional persisted logins, temp uploads).
  dataDir: path.resolve(process.env.DATA_DIR || path.join(SERVER_ROOT, 'data')),
  tmpDir: path.resolve(process.env.TMP_DIR || path.join(os.tmpdir(), 'sound-sticker')),

  // Serve the built frontend from this folder if it exists (single-process deploy).
  webDist: path.resolve(process.env.WEB_DIST || path.join(SERVER_ROOT, '..', 'web', 'dist')),

  // Sessions
  sessionIdleMinutes: num(process.env.SESSION_IDLE_MINUTES, 30),
  // false = logins live only in memory (like the reference site). true = saved to dataDir/sessions.
  persistLogins: bool(process.env.PERSIST_LOGINS, false),

  // Media limits
  maxUploadMb: num(process.env.MAX_UPLOAD_MB, 100),
  maxSeconds: num(process.env.MAX_SECONDS, 25),
  maxStickerKb: num(process.env.MAX_STICKER_KB, 500), // 1 KB = 1000 bytes, to stay safely inside WhatsApp's limit
  maxConcurrentJobs: num(process.env.MAX_CONCURRENT_JOBS, 2),

  // Abuse protection
  sendsPerWindow: num(process.env.SENDS_PER_WINDOW, 10),
  sendWindowMinutes: num(process.env.SEND_WINDOW_MINUTES, 10),

  // How the audio travels with the sticker. See README "Audio attach modes".
  //   embedded       - audio inside the sticker (StickerMessage.audioMessage, field 26) (default)
  //   audio-sticker  - same, wrapped in Message.audioStickerMessage (field 134)
  //   associated     - sticker, then an audio message linked via MessageAssociation
  //   voice-note     - sticker, then a normal voice note (always plays, separate bubble)
  //   sticker-only
  audioMode: process.env.AUDIO_MODE || 'embedded',
  // Numeric MessageAssociation.AssociationType used in "associated" mode only.
  audioAssociationType: num(process.env.AUDIO_ASSOCIATION_TYPE, 11),
  // Mark the attached audio as push-to-talk (voice note style).
  audioPtt: bool(process.env.AUDIO_PTT, true),

  // Debug: save the wire format of stickers/audio YOU send (from any of your devices) to
  // dataDir/captures. Used to learn how a working sound sticker is structured.
  captureMessages: bool(process.env.CAPTURE_MESSAGES, false),

  logLevel: process.env.LOG_LEVEL || 'info',
};
