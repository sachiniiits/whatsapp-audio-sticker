// Schema-light protobuf reader for the diagnostics page.
//
// Baileys' generated classes silently drop fields they don't know, and WhatsApp keeps adding
// new ones (the sound in a sticker is one). This reads the raw decrypted message bytes
// instead, names the fields we know (from whatsmeow's WAWebProtobufsE2E.proto) and lists the
// rest by number, so a report shows everything a real WhatsApp client put in the message.
//
// Reports must be safe to paste into a public issue: links, phone numbers, keys and message
// text never appear in them. Only field numbers, sizes, mimetypes and plain numbers do.
// No dependencies, so Node tests can import it too (tools/test/diagnostics.test.js).

const WIRE_VARINT = 0;
const WIRE_I64 = 1;
const WIRE_LEN = 2;
const WIRE_I32 = 5;
const utf8 = new TextDecoder('utf-8', { fatal: true });

function readVarint(buf, pos) {
  let value = 0n;
  let shift = 0n;
  while (pos < buf.length) {
    const byte = buf[pos++];
    value |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return { value, pos };
    shift += 7n;
    if (shift > 70n) break;
  }
  throw new Error('bad varint');
}

/** Bytes -> [{ field, wire, value?, bytes? }], or null when it isn't a protobuf message. */
export function decodeFields(buf) {
  const fields = [];
  let pos = 0;
  try {
    while (pos < buf.length) {
      const tag = readVarint(buf, pos);
      pos = tag.pos;
      const field = Number(tag.value >> 3n);
      const wire = Number(tag.value & 7n);
      if (field === 0) return null;
      if (wire === WIRE_VARINT) {
        const v = readVarint(buf, pos);
        pos = v.pos;
        fields.push({ field, wire: 'varint', value: v.value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v.value) : v.value.toString() });
      } else if (wire === WIRE_I64) {
        if (pos + 8 > buf.length) return null;
        const view = new DataView(buf.buffer, buf.byteOffset + pos, 8);
        fields.push({ field, wire: 'i64', value: view.getBigUint64(0, true).toString() });
        pos += 8;
      } else if (wire === WIRE_I32) {
        if (pos + 4 > buf.length) return null;
        const view = new DataView(buf.buffer, buf.byteOffset + pos, 4);
        fields.push({ field, wire: 'i32', value: view.getUint32(0, true) });
        pos += 4;
      } else if (wire === WIRE_LEN) {
        const len = readVarint(buf, pos);
        pos = len.pos;
        const end = pos + Number(len.value);
        if (end > buf.length) return null;
        fields.push({ field, wire: 'len', bytes: buf.subarray(pos, end) });
        pos = end;
      } else {
        return null; // groups or garbage
      }
    }
  } catch {
    return null;
  }
  return fields;
}

// Field kinds:
//   a schema name   nested message we know
//   'int'           number, shown
//   'string'        short label such as a mimetype, shown
//   'bytes'         binary (hashes, keys, sidecars, thumbnails), size only
//   'text'          words the person wrote, length only
//   'removed'       links, paths and phone numbers, never shown
//   'shape'         message we don't model: nested field numbers and numbers only
const FUTURE_PROOF = {
  37: 'viewOnceMessage', 40: 'ephemeralMessage', 53: 'documentWithCaptionMessage', 55: 'viewOnceMessageV2',
  58: 'editedMessage', 59: 'viewOnceMessageV2Extension', 62: 'groupMentionedMessage', 67: 'botInvokeMessage',
  74: 'lottieStickerMessage', 85: 'eventCoverImage', 87: 'statusMentionMessage', 90: 'pollCreationOptionImageMessage',
  91: 'associatedChildMessage', 92: 'groupStatusMentionMessage', 93: 'pollCreationMessageV4', 95: 'statusAddYours',
  96: 'groupStatusMessage', 99: 'limitSharingMessage', 100: 'botTaskMessage', 101: 'questionMessage',
  103: 'groupStatusMessageV2', 104: 'botForwardedMessage', 106: 'questionReplyMessage', 116: 'newsletterAdminProfileMessage',
  118: 'spoilerMessage', 126: 'newsletterAdminProfileStatusMessage', 131: 'botPlatformRegistrationSuccessMessage',
  132: 'newsletterScheduledMessage', 133: 'acp2SettingMessage', 134: 'audioStickerMessage', 137: 'botGroupParticipantMessage',
};

const SCHEMAS = {
  Message: {
    1: ['conversation', 'text'],
    2: ['senderKeyDistributionMessage', 'shape'],
    3: ['imageMessage', 'shape'],
    6: ['extendedTextMessage', 'shape'],
    7: ['documentMessage', 'shape'],
    8: ['audioMessage', 'AudioMessage'],
    9: ['videoMessage', 'shape'],
    12: ['protocolMessage', 'shape'],
    26: ['stickerMessage', 'StickerMessage'],
    31: ['deviceSentMessage', 'DeviceSentMessage'],
    35: ['messageContextInfo', 'MessageContextInfo'],
    46: ['reactionMessage', 'shape'],
    86: ['stickerPackMessage', 'shape'],
    135: ['instantImageMessage', 'shape'],
    140: ['instantVideoMessage', 'shape'],
    ...Object.fromEntries(Object.entries(FUTURE_PROOF).map(([n, name]) => [n, [name, 'FutureProofMessage']])),
  },
  FutureProofMessage: { 1: ['message', 'Message'] },
  DeviceSentMessage: { 1: ['destinationJID', 'removed'], 2: ['message', 'Message'], 3: ['phash', 'removed'] },
  StickerMessage: {
    1: ['URL', 'removed'], 2: ['fileSHA256', 'bytes'], 3: ['fileEncSHA256', 'bytes'], 4: ['mediaKey', 'bytes'],
    5: ['mimetype', 'string'], 6: ['height', 'int'], 7: ['width', 'int'], 8: ['directPath', 'removed'],
    9: ['fileLength', 'int'], 10: ['mediaKeyTimestamp', 'int'], 11: ['firstFrameLength', 'int'],
    12: ['firstFrameSidecar', 'bytes'], 13: ['isAnimated', 'int'], 16: ['pngThumbnail', 'bytes'],
    17: ['contextInfo', 'shape'], 18: ['stickerSentTS', 'int'], 19: ['isAvatar', 'int'], 20: ['isAiSticker', 'int'],
    21: ['isLottie', 'int'], 22: ['accessibilityLabel', 'text'], 24: ['premium', 'int'], 25: ['emojis', 'string'],
    26: ['audioMessage', 'AudioMessage'],
  },
  AudioMessage: {
    1: ['URL', 'removed'], 2: ['mimetype', 'string'], 3: ['fileSHA256', 'bytes'], 4: ['fileLength', 'int'],
    5: ['seconds', 'int'], 6: ['PTT', 'int'], 7: ['mediaKey', 'bytes'], 8: ['fileEncSHA256', 'bytes'],
    9: ['directPath', 'removed'], 10: ['mediaKeyTimestamp', 'int'], 17: ['contextInfo', 'shape'],
    18: ['streamingSidecar', 'bytes'], 19: ['waveform', 'bytes'], 20: ['backgroundArgb', 'int'], 21: ['viewOnce', 'int'],
    22: ['accessibilityLabel', 'text'],
  },
  MessageContextInfo: {
    1: ['deviceListMetadata', 'shape'], 2: ['deviceListMetadataVersion', 'int'], 3: ['messageSecret', 'bytes'],
    4: ['paddingBytes', 'bytes'], 5: ['messageAddOnDurationInSecs', 'int'], 9: ['messageAddOnExpiryType', 'int'],
    10: ['messageAssociation', 'shape'],
  },
};

const MEDIA_KINDS = { StickerMessage: 'sticker', AudioMessage: 'audio' };
// Messages that never need reporting: texts, reactions, protocol and key-distribution noise.
const BORING = new Set([1, 2, 6, 12, 35, 46]);

// Only mimetype-shaped strings are ever shown ("audio/ogg; codecs=opus"), never free text.
const isLabel = (s) => s.length <= 60 && /^[a-z]+\/[a-z0-9.+-]+(; ?[a-z0-9.+=-]+)*$/i.test(s);

function tryText(bytes) {
  try {
    const s = utf8.decode(bytes);
    return /^[\x20-\x7e\t\r\n]*$/.test(s) ? s : null;
  } catch {
    return null;
  }
}

const sizeOf = (f) => (f.wire === 'len' ? `<${f.bytes.length} bytes>` : String(f.value));

function describeShape(fields, indent, lines) {
  for (const f of fields) {
    const head = `${indent}#${f.field}`;
    if (f.wire !== 'len') {
      lines.push(`${head}: ${f.value}`);
      continue;
    }
    const nested = f.bytes.length ? decodeFields(f.bytes) : null;
    const text = tryText(f.bytes);
    if (text !== null && isLabel(text)) lines.push(`${head}: "${text}"`);
    else if (nested?.length && text === null) {
      lines.push(head);
      describeShape(nested, `${indent}  `, lines);
    } else if (text !== null) lines.push(`${head}: <text, ${text.length} chars>`);
    else lines.push(`${head}: <${f.bytes.length} bytes>`);
  }
}

function describeFields(fields, schemaName, indent, lines) {
  const schema = SCHEMAS[schemaName];
  for (const f of fields) {
    const known = schema[f.field];
    if (!known) {
      // Unknown to us: show what it looks like, the reason this page exists.
      const before = lines.length;
      describeShape([f], indent, lines);
      lines[before] = lines[before].replace(`#${f.field}`, `#${f.field} (unknown)`);
      continue;
    }
    const [name, kind] = known;
    const head = `${indent}#${f.field} ${name}`;
    if (SCHEMAS[kind]) {
      const nested = f.wire === 'len' ? decodeFields(f.bytes) : null;
      if (!nested) lines.push(`${head}: <${sizeOf(f)}, not readable>`);
      else {
        lines.push(head);
        describeFields(nested, kind, `${indent}  `, lines);
      }
    } else if (kind === 'int') lines.push(`${head}: ${f.wire === 'len' ? sizeOf(f) : f.value}`);
    else if (kind === 'string') {
      const text = f.wire === 'len' ? tryText(f.bytes) : null;
      lines.push(`${head}: ${text !== null && isLabel(text) ? `"${text}"` : sizeOf(f)}`);
    } else if (kind === 'text') lines.push(`${head}: <text, ${f.wire === 'len' ? f.bytes.length : 0} bytes>`);
    else if (kind === 'removed') lines.push(`${head}: <removed>`);
    else if (kind === 'bytes') lines.push(`${head}: ${sizeOf(f)}`);
    else {
      const nested = f.wire === 'len' && f.bytes.length ? decodeFields(f.bytes) : null;
      if (nested) {
        lines.push(head);
        describeShape(nested, `${indent}  `, lines);
      } else lines.push(`${head}: ${sizeOf(f)}`);
    }
  }
}

/** Raw Message bytes -> an indented, scrubbed text tree of every field. */
export function describeMessage(raw) {
  const fields = decodeFields(raw);
  if (!fields) return '<not a protobuf message>';
  const lines = ['Message'];
  describeFields(fields, 'Message', '  ', lines);
  return lines.join('\n');
}

/**
 * Every sticker and audio inside the message, with what's needed to download it:
 * [{ kind, path: [names], mimetype, directPath, mediaKey, fileLength }]
 */
export function findMedia(raw) {
  const found = [];
  const walk = (bytes, schemaName, path) => {
    const fields = decodeFields(bytes);
    if (!fields) return;
    const schema = SCHEMAS[schemaName];
    if (MEDIA_KINDS[schemaName]) {
      const get = (n) => fields.find((f) => f.field === n);
      const str = (f) => (f?.wire === 'len' ? tryText(f.bytes) : null);
      const isSticker = schemaName === 'StickerMessage';
      found.push({
        kind: MEDIA_KINDS[schemaName],
        path,
        mimetype: str(get(isSticker ? 5 : 2)),
        directPath: str(get(isSticker ? 8 : 9)),
        mediaKey: get(isSticker ? 4 : 7)?.bytes ?? null,
        fileLength: get(isSticker ? 9 : 4)?.value ?? null,
      });
    }
    for (const f of fields) {
      const known = schema[f.field];
      if (known && SCHEMAS[known[1]] && f.wire === 'len') walk(f.bytes, known[1], [...path, known[0]]);
    }
  };
  walk(raw, 'Message', []);
  return found;
}

/** True for messages a report should cover: stickers, audio, or anything we don't recognise. */
export function isWorthReporting(raw) {
  const fields = decodeFields(raw);
  if (!fields) return false;
  if (findMedia(raw).length) return true;
  const inner = (fs) => {
    for (const f of fs) {
      if (f.field === 31 && f.wire === 'len') {
        const dsm = decodeFields(f.bytes);
        const msg = dsm?.find((d) => d.field === 2 && d.wire === 'len');
        if (msg) return inner(decodeFields(msg.bytes) || []);
      }
    }
    return fs;
  };
  return inner(fields).some((f) => !BORING.has(f.field) && f.field !== 31);
}

/** Does `haystack` contain the byte sequence `needle`? Used to match raw decodes to messages. */
export function containsBytes(haystack, needle) {
  if (!needle?.length || needle.length > haystack.length) return false;
  const first = needle[0];
  outer: for (let i = haystack.indexOf(first); i !== -1 && i <= haystack.length - needle.length; i = haystack.indexOf(first, i + 1)) {
    for (let j = 1; j < needle.length; j++) if (haystack[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}
