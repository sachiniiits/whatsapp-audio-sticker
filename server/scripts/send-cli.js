// Phase 1: convert a video and send it as a sound sticker using the CLI login.
//   npm run cli:send -- <video> <phone> [--mode associated|voice-note|sticker-only] [--assoc 11] [--no-ptt] [--auth cli]
// Tip: send to your own number first; it lands in "Message yourself".
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../src/config.js';
import { convertToSoundSticker } from '../src/media.js';
import { normalizePhone } from '../src/phone.js';
import { sendSoundSticker } from '../src/whatsapp/send.js';
import { cliLogger, connectCli, parseArgs } from './_cli.js';

const { positional, flags } = parseArgs();
const [input, phoneArg] = positional;
const digits = normalizePhone(phoneArg || '');
if (!input || !digits) {
  console.error('Usage: npm run cli:send -- <video> <phone-with-country-code> [--mode associated|voice-note|sticker-only] [--assoc N]');
  process.exit(1);
}

const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sound-sticker-cli-'));
const logger = cliLogger();
try {
  const media = await convertToSoundSticker(path.resolve(input), workDir, {
    onProgress: (s, pct, msg) => msg && console.log(`[${String(pct).padStart(3)}%] ${msg}`),
  });
  console.log(`Sticker ${Math.round(media.stickerBytes / 1024)} KB @ ${media.fps} fps, ${media.seconds}s, audio: ${media.hasAudio ? 'yes' : 'none'}`);

  const conn = await connectCli({ authName: flags.auth || 'cli', logger });
  const jid = await conn.resolveJid(digits);
  if (!jid) throw new Error(`${digits} is not on WhatsApp.`);

  const result = await sendSoundSticker(conn.sock, jid, {
    webpPath: media.webpPath,
    audioPath: media.audioPath,
    seconds: media.seconds,
    mode: flags.mode || config.audioMode,
    associationType: flags.assoc !== undefined ? Number(flags.assoc) : config.audioAssociationType,
    ptt: flags['no-ptt'] ? false : config.audioPtt,
    logger,
    onProgress: (stage, msg) => console.log(`[${stage}] ${msg}`),
  });
  console.log('Sent:', result);
  await new Promise((r) => setTimeout(r, 3000)); // let acks flush
  await conn.close();
} catch (err) {
  console.error(`Failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await fs.rm(workDir, { recursive: true, force: true });
  setTimeout(() => process.exit(), 500);
}
