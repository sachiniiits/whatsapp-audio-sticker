// Records how stickers / audio / associated messages look on the wire, including fields
// Baileys' generated proto doesn't know about (it silently drops those when decoding).
import fs from 'node:fs/promises';
import path from 'node:path';
import { BufferJSON, getContentType, proto } from 'baileys';
import { decodeRaw, formatRaw } from './protobuf-dump.js';

const recent = [];
let installed = false;

/** Patch proto.Message.decode once so we keep the raw decrypted bytes of recent messages. */
export function installRawCapture() {
  if (installed) return;
  installed = true;
  const originalDecode = proto.Message.decode.bind(proto.Message);
  proto.Message.decode = (reader, length) => {
    const decoded = originalDecode(reader, length);
    if (reader instanceof Uint8Array && length === undefined) {
      recent.push({ raw: Buffer.from(reader), decoded, inner: decoded.deviceSentMessage?.message });
      if (recent.length > 100) recent.shift();
    }
    return decoded;
  };
}

const INTERESTING = /sticker|audio|associatedChild|lottie/i;

export function isInteresting(message, { all = false } = {}) {
  if (!message) return false;
  if (all) return true;
  const keys = JSON.stringify(Object.keys(message)) + JSON.stringify(Object.keys(message.deviceSentMessage?.message || {}));
  return INTERESTING.test(keys) || Boolean(message.messageContextInfo?.messageAssociation);
}

function findRaw(message) {
  for (let i = recent.length - 1; i >= 0; i--) {
    const r = recent[i];
    if (r.decoded === message || r.inner === message) return r.raw;
  }
  // Baileys may Object.assign several decodes into one message; match on a media hash.
  const target = JSON.stringify(message, BufferJSON.replacer);
  for (let i = recent.length - 1; i >= 0; i--) {
    const sub = recent[i].inner || recent[i].decoded;
    const hash = sub && Object.values(sub).find((v) => v?.fileSha256)?.fileSha256;
    if (hash && target.includes(Buffer.from(hash).toString('base64'))) return recent[i].raw;
  }
  return null;
}

/** Save one Baileys WAMessage to outDir. Returns { file, summary }. */
export async function saveCapture(m, outDir, upsertType) {
  await fs.mkdir(outDir, { recursive: true });
  const raw = findRaw(m.message);
  const rawTree = raw ? decodeRaw(raw) : null;
  const contentType = getContentType(m.message);
  const assoc =
    m.message?.associatedChildMessage?.message?.messageContextInfo?.messageAssociation ||
    m.message?.messageContextInfo?.messageAssociation ||
    null;
  const record = {
    capturedAt: new Date().toISOString(),
    upsertType,
    key: m.key,
    contentType,
    association: assoc,
    message: m.message,
    rawHex: raw?.toString('hex') || null,
    rawTree,
  };
  const file = path.join(outDir, `${Date.now()}-${contentType || 'unknown'}-${m.key.id}.json`);
  await fs.writeFile(file, JSON.stringify(record, BufferJSON.replacer, 2));
  const summary = [
    `${m.key.fromMe ? 'sent by me' : 'from ' + (m.key.remoteJid || '?')}  id=${m.key.id}  type=${contentType}`,
    assoc ? `association: type=${assoc.associationType} parent=${assoc.parentMessageKey?.id}` : null,
    rawTree ? formatRaw(rawTree) : '(raw bytes not captured; see JSON)',
  ]
    .filter(Boolean)
    .join('\n');
  return { file, summary };
}
