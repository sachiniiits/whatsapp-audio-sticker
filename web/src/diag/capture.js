// Records how the stickers you send from your phone look on the wire, for the diagnostics page.
//
// A linked device gets a copy of every message you send from your phone. Baileys decodes it
// with its generated classes, which drop fields they don't know (such as the sound inside a
// sticker), so this keeps the raw decrypted bytes of recent decodes and matches each message
// you send back to its own bytes by a hash or secret only that message contains.
import { proto } from 'baileys';
import { downloadMedia, probeAudio, probeWebp } from './media-probe.js';
import { containsBytes, describeMessage, findMedia, isWorthReporting } from './wire.js';

const MAX_RECENT = 60;
const recent = [];
let installed = false;

/** Wrap proto.Message.decode once to keep the raw bytes of top-level message decodes. */
function installRawCapture() {
  if (installed) return;
  installed = true;
  const decode = proto.Message.decode;
  proto.Message.decode = function decodeAndKeep(reader, length) {
    const decoded = decode.call(this, reader, length);
    // Top-level decodes get a whole buffer; nested ones get a Reader and a length.
    if (reader instanceof Uint8Array && length === undefined) {
      recent.push(new Uint8Array(reader));
      if (recent.length > MAX_RECENT) recent.shift();
    }
    return decoded;
  };
}

/** Byte strings in a Baileys-decoded message that also occur in its raw bytes, and nowhere else. */
function fingerprints(message, out = [], depth = 0) {
  if (!message || typeof message !== 'object' || depth > 8) return out;
  for (const [key, value] of Object.entries(message)) {
    if ((key === 'fileSha256' || key === 'messageSecret') && value instanceof Uint8Array && value.length >= 16) out.push(value);
    else if (value && typeof value === 'object' && !(value instanceof Uint8Array)) fingerprints(value, out, depth + 1);
  }
  return out;
}

function findRaw(message) {
  const marks = fingerprints(message);
  for (let i = recent.length - 1; i >= 0; i--) {
    if (marks.some((mark) => containsBytes(recent[i], mark))) return recent[i];
  }
  return null;
}

const bareUser = (jid) => (jid || '').split('@')[0].split(':')[0];
const kb = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10} KB` : `${n} bytes`);

function describeFile(kind, info) {
  if (kind === 'sticker') {
    if (info.format !== 'webp') return `not a WebP file, ${kb(info.bytes)}`;
    return [
      'webp',
      `${info.width}x${info.height}`,
      info.animated ? `animated, ${info.frames} frames, ${info.seconds} s, loops ${info.loops ?? '?'}` : 'still',
      info.alpha ? 'transparent' : 'no transparency',
      kb(info.bytes),
    ].join(', ');
  }
  const parts = [info.container];
  if (info.codec) parts.push(info.codec);
  if (info.channels) parts.push(`${info.channels} channel${info.channels === 1 ? '' : 's'}`);
  if (info.inputSampleRate) parts.push(`${info.inputSampleRate} Hz input`);
  if (info.sampleRate) parts.push(`${info.sampleRate} Hz`);
  if (info.preSkip !== undefined) parts.push(`pre-skip ${info.preSkip}`);
  if (info.seconds !== undefined) parts.push(`${info.seconds} s`);
  if (info.brand) parts.push(`brand ${info.brand}`);
  if (info.magic) parts.push(`starts ${info.magic}`);
  parts.push(kb(info.bytes));
  return parts.join(', ');
}

function contentsLine(media) {
  const sticker = media.find((m) => m.kind === 'sticker');
  const audio = media.filter((m) => m.kind === 'audio');
  if (!sticker && !audio.length) return 'no sticker or audio (an unrecognised message type)';
  if (!sticker) return 'audio only';
  const inner = audio.find((a) => a.path.join('>').startsWith(sticker.path.join('>')));
  const wrapper = sticker.path.filter((p) => !['deviceSentMessage', 'message'].includes(p) && p !== 'stickerMessage');
  const where = wrapper.length ? `, wrapped in ${wrapper.join(' > ')}` : '';
  return inner ? `sticker with sound inside it${where}` : `sticker without sound${where}`;
}

class DiagnosticsCapture extends EventTarget {
  constructor() {
    super();
    this.reports = [];
    this.sock = null;
    this.onUpsert = (event) => this.handle(event);
  }

  /** Follow the page's WhatsApp client, re-attaching whenever it opens a new socket. */
  start(client) {
    installRawCapture();
    const attach = () => {
      if (client.sock === this.sock) return;
      this.sock?.ev.off('messages.upsert', this.onUpsert);
      this.sock = client.sock;
      this.sock?.ev.on('messages.upsert', this.onUpsert);
    };
    client.addEventListener('change', attach);
    attach();
    return () => {
      client.removeEventListener('change', attach);
      this.sock?.ev.off('messages.upsert', this.onUpsert);
      this.sock = null;
    };
  }

  handle({ messages, type }) {
    if (type !== 'notify') return; // only new messages, not history
    for (const m of messages) {
      if (!m.key?.fromMe || !m.message) continue;
      const raw = findRaw(m.message);
      if (!raw || !isWorthReporting(raw)) continue;
      this.add(m, raw);
    }
  }

  add(m, raw, { demo = false } = {}) {
    const me = this.sock?.user;
    const chatUser = bareUser(m.key.remoteJid);
    const ownChat = Boolean(me) && [bareUser(me.id), bareUser(me.lid)].includes(chatUser);
    const media = findMedia(raw);
    const report = {
      n: this.reports.length + 1,
      at: new Date(),
      idPrefix: (m.key.id || '').slice(0, 2),
      chat: ownChat ? 'Message yourself' : m.key.remoteJid?.endsWith('@g.us') ? 'a group' : 'another chat',
      contents: contentsLine(media),
      structure: describeMessage(raw),
      files: media.map((item) => ({ kind: item.kind, path: item.path.join(' > '), status: 'Downloading…' })),
    };
    this.reports.push(report);
    if (demo) report.files.forEach((f) => (f.status = 'sample, nothing downloaded'));
    else media.forEach((item, i) => this.probe(report, i, item));
    this.changed();
  }

  /** Development only (?diagnostics&demo): a made-up sticker with sound, to see the layout. */
  addDemo() {
    const sticker = proto.Message.StickerMessage.encode({ mimetype: 'image/webp', isAnimated: true, width: 512, height: 512 }).finish();
    const audio = proto.Message.AudioMessage.encode({ mimetype: 'audio/ogg; codecs=opus', seconds: 4, ptt: true, waveform: new Uint8Array(64) }).finish();
    // Field 26 in both Message and StickerMessage has tag 210, the 2-byte varint d2 01.
    const withAudio = new Uint8Array([...sticker, 0xd2, 0x01, audio.length, ...audio]);
    const raw = new Uint8Array([0xd2, 0x01, withAudio.length, ...withAudio]);
    this.add({ key: { id: 'DEMO', remoteJid: 'demo@s.whatsapp.net' } }, raw, { demo: true });
  }

  async probe(report, i, item) {
    try {
      const plain = await downloadMedia(item);
      report.files[i].status = describeFile(item.kind, item.kind === 'sticker' ? probeWebp(plain) : probeAudio(plain));
    } catch (err) {
      report.files[i].status = `couldn't read the file (${err.message})`;
    }
    this.changed();
  }

  changed() {
    this.reports = [...this.reports];
    this.dispatchEvent(new CustomEvent('change'));
  }
}

export const diagnostics = new DiagnosticsCapture();

/** Plain text of one report, safe to paste publicly: no numbers, links, keys or message text. */
export function reportText(r) {
  return [
    `WhatsApp Audio Stickers diagnostics, report ${r.n}`,
    `Captured: ${r.at.toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    `Message id starts with: ${r.idPrefix || '?'}`,
    `Chat: ${r.chat}`,
    `Contains: ${r.contents}`,
    ...r.files.map((f) => `${f.kind === 'sticker' ? 'Sticker' : 'Sound'} file (${f.path}): ${f.status}`),
    '',
    r.structure,
  ].join('\n');
}

/** Wrapped in a code block so it reads well when pasted into a GitHub issue. */
export const reportMarkdown = (reports) => reports.map((r) => `\`\`\`\n${reportText(r)}\n\`\`\``).join('\n\n');
