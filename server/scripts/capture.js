// Phase 0: capture how a real "sound sticker" is structured on the wire.
//
// Link an account here, then send a sound sticker that you know works (from the reference
// site or an official WhatsApp build) to your own number, or forward one from your phone.
// Linked devices get a copy of what you send, so this tool sees the exact message.
// Captures go to server/data/captures/ with Baileys' JSON plus a raw protobuf dump.
//
//   npm run cli:capture                 -> uses .auth/capture, only messages you send
//   npm run cli:capture -- --incoming   -> also messages from others
//   npm run cli:capture -- --all        -> every message type, not just stickers/audio
import path from 'node:path';
import { config } from '../src/config.js';
import { installRawCapture, isInteresting, saveCapture } from '../src/capture.js';
import { connectCli, parseArgs } from './_cli.js';

const { flags } = parseArgs();
const outDir = path.join(config.dataDir, 'captures');
installRawCapture();

const conn = await connectCli({ authName: flags.auth || 'capture' });
console.log(`\nListening as ${conn.sock.user?.id}. Send a sound sticker to your own number. Ctrl+C to stop.\n`);

conn.on('message', async ({ messages, type }) => {
  for (const m of messages) {
    if (!m.key.fromMe && !flags.incoming) continue;
    if (!isInteresting(m.message, { all: Boolean(flags.all) })) continue;
    const { file, summary } = await saveCapture(m, outDir, type);
    console.log('─'.repeat(70));
    console.log(summary);
    console.log(`saved → ${file}`);
  }
});

process.on('SIGINT', async () => {
  await conn.close();
  process.exit(0);
});
