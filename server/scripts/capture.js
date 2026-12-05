// Phase 0: capture how a real "sound sticker" is structured on the wire.
//
// Link a TEST account here, then send it a sound sticker from:
//   - an official WhatsApp app that can make sound stickers, or
//   - the reference site (link a second test account there and send to this one).
// Every incoming sticker / audio / associated message is saved to server/data/captures/
// with both Baileys' decoded JSON and a schema-less dump of the raw protobuf bytes, so
// fields Baileys doesn't know about yet are still visible.
//
//   npm run cli:capture                 -> uses .auth/capture
//   npm run cli:capture -- --all        -> save every incoming message, not just stickers/audio
import fs from 'node:fs/promises';
import path from 'node:path';
import { BufferJSON, getContentType, proto } from 'baileys';
import { config } from '../src/config.js';
import { decodeRaw, formatRaw } from '../src/protobuf-dump.js';
import { connectCli, parseArgs } from './_cli.js';

const { flags } = parseArgs();
const outDir = path.join(config.dataDir, 'captures');
await fs.mkdir(outDir, { recursive: true });

// Keep the raw decrypted bytes of recently decoded messages.
const recent = [];
const originalDecode = proto.Message.decode.bind(proto.Message);
proto.Message.decode = (reader, length) => {
  const decoded = originalDecode(reader, length);
  if (reader instanceof Uint8Array && length === undefined) {
    recent.push({ raw: Buffer.from(reader), decoded, inner: decoded.deviceSentMessage?.message, at: Date.now() });
    if (recent.length > 100) recent.shift();
  }
  return decoded;
};

const INTERESTING = /sticker|audio|associatedChild|lottie/i;

function isInteresting(message) {
  if (!message) return false;
  if (flags.all) return true;
  const json = JSON.stringify(Object.keys(message));
  return INTERESTING.test(json) || Boolean(message.messageContextInfo?.messageAssociation);
}

function findRaw(message) {
  for (let i = recent.length - 1; i >= 0; i--) {
    const r = recent[i];
    if (r.decoded === message || r.inner === message) return r.raw;
  }
  // Object.assign may have merged several decodes; fall back to the newest match on a media hash.
  const target = JSON.stringify(message, BufferJSON.replacer);
  for (let i = recent.length - 1; i >= 0; i--) {
    const r = recent[i];
    const sub = r.inner || r.decoded;
    const hash = sub && Object.values(sub).find((v) => v?.fileSha256)?.fileSha256;
    if (hash && target.includes(Buffer.from(hash).toString('base64'))) return r.raw;
  }
  return null;
}

const conn = await connectCli({ authName: flags.auth || 'capture' });
console.log(`\nListening as ${conn.sock.user?.id}. Send a sound sticker to this account. Ctrl+C to stop.\n`);

conn.on('message', async ({ messages, type }) => {
  for (const m of messages) {
    if (!isInteresting(m.message)) continue;
    const raw = findRaw(m.message);
    const rawTree = raw ? decodeRaw(raw) : null;
    const contentType = getContentType(m.message);
    const assoc = m.message?.associatedChildMessage?.message?.messageContextInfo?.messageAssociation || m.message?.messageContextInfo?.messageAssociation;
    const record = {
      capturedAt: new Date().toISOString(),
      upsertType: type,
      key: m.key,
      pushName: m.pushName,
      contentType,
      association: assoc || null,
      message: m.message,
      rawHex: raw?.toString('hex') || null,
      rawTree,
    };
    const file = path.join(outDir, `${Date.now()}-${contentType || 'unknown'}-${m.key.id}.json`);
    await fs.writeFile(file, JSON.stringify(record, BufferJSON.replacer, 2));

    console.log('─'.repeat(70));
    console.log(`${m.key.fromMe ? 'sent by me' : 'from ' + (m.key.remoteJid || '?')}  id=${m.key.id}  type=${contentType}`);
    if (assoc) console.log(`association: type=${assoc.associationType} parent=${assoc.parentMessageKey?.id}`);
    console.log(rawTree ? formatRaw(rawTree) : '(raw bytes not captured; see JSON)');
    console.log(`saved → ${file}`);
  }
});

process.on('SIGINT', async () => {
  await conn.close();
  process.exit(0);
});
