// Schema-less protobuf wire decoder.
// Baileys' generated proto classes drop fields they don't know about. When we capture a
// real "sound sticker" from WhatsApp we need to see *every* field, including new ones,
// so this walks the raw bytes and prints field numbers, wire types and values.

const WIRE = { VARINT: 0, I64: 1, LEN: 2, I32: 5 };

function readVarint(buf, pos) {
  let result = 0n;
  let shift = 0n;
  while (pos < buf.length) {
    const byte = buf[pos++];
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return { value: result, pos };
    shift += 7n;
    if (shift > 70n) break;
  }
  throw new Error('bad varint');
}

/** Try to decode a buffer as a protobuf message. Returns null if it isn't one. */
export function decodeRaw(buf, depth = 0) {
  if (depth > 12) return null;
  const fields = [];
  let pos = 0;
  try {
    while (pos < buf.length) {
      const tag = readVarint(buf, pos);
      pos = tag.pos;
      const field = Number(tag.value >> 3n);
      const wire = Number(tag.value & 7n);
      if (field === 0) return null;
      if (wire === WIRE.VARINT) {
        const v = readVarint(buf, pos);
        pos = v.pos;
        fields.push({ field, wire: 'varint', value: v.value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v.value) : v.value.toString() });
      } else if (wire === WIRE.I64) {
        if (pos + 8 > buf.length) return null;
        fields.push({ field, wire: 'i64', value: buf.readBigUInt64LE(pos).toString() });
        pos += 8;
      } else if (wire === WIRE.I32) {
        if (pos + 4 > buf.length) return null;
        fields.push({ field, wire: 'i32', value: buf.readUInt32LE(pos) });
        pos += 4;
      } else if (wire === WIRE.LEN) {
        const len = readVarint(buf, pos);
        pos = len.pos;
        const end = pos + Number(len.value);
        if (end > buf.length) return null;
        const chunk = buf.subarray(pos, end);
        pos = end;
        fields.push({ field, wire: 'len', ...describeBytes(chunk, depth) });
      } else {
        return null; // groups / invalid
      }
    }
  } catch {
    return null;
  }
  return fields;
}

function describeBytes(chunk, depth) {
  const text = chunk.toString('utf8');
  const printable = chunk.length > 0 && /^[\x20-\x7e\t\r\n]*$/.test(text);
  if (printable) return { string: text };
  const nested = chunk.length > 0 ? decodeRaw(chunk, depth + 1) : null;
  if (nested && nested.length) return { message: nested };
  return { bytes: chunk.length > 48 ? `${chunk.subarray(0, 48).toString('hex')}… (${chunk.length} bytes)` : chunk.toString('hex') };
}

/** Pretty text tree for terminals. */
export function formatRaw(fields, indent = '') {
  if (!fields) return `${indent}<not a protobuf message>`;
  return fields
    .map((f) => {
      const head = `${indent}#${f.field} (${f.wire})`;
      if (f.message) return `${head}\n${formatRaw(f.message, indent + '  ')}`;
      if (f.string !== undefined) return `${head} "${f.string.length > 200 ? f.string.slice(0, 200) + '…' : f.string}"`;
      if (f.bytes !== undefined) return `${head} 0x${f.bytes}`;
      return `${head} ${f.value}`;
    })
    .join('\n');
}
