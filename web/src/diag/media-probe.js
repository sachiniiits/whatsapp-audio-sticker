// Download, decrypt and inspect the sticker and sound files of a captured message, so a
// report also says what's inside them (codec, channels, length, frames) without ffmpeg.
// WebCrypto only and no dependencies, so Node tests can import it too.

const subtle = globalThis.crypto.subtle;
const MEDIA_HOST = 'https://mmg.whatsapp.net';
const HKDF_INFO = { sticker: 'WhatsApp Image Keys', image: 'WhatsApp Image Keys', audio: 'WhatsApp Audio Keys', video: 'WhatsApp Video Keys' };

/** WhatsApp media scheme: HKDF(mediaKey) -> iv | cipherKey | macKey, AES-256-CBC, 10-byte HMAC tail. */
export async function decryptMedia(encrypted, mediaKey, kind) {
  const base = await subtle.importKey('raw', mediaKey, 'HKDF', false, ['deriveBits']);
  const info = new TextEncoder().encode(HKDF_INFO[kind] || HKDF_INFO.image);
  const expanded = new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info }, base, 112 * 8));
  const iv = expanded.slice(0, 16);
  const cipherKey = expanded.slice(16, 48);
  const macKey = expanded.slice(48, 80);

  const body = encrypted.subarray(0, encrypted.length - 10);
  const mac = encrypted.subarray(encrypted.length - 10);
  const hmacKey = await subtle.importKey('raw', macKey, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signed = new Uint8Array(await subtle.sign('HMAC', hmacKey, concat(iv, body)));
  if (!mac.every((b, i) => b === signed[i])) throw new Error('media check failed (wrong key or damaged file)');
  const aesKey = await subtle.importKey('raw', cipherKey, { name: 'AES-CBC' }, false, ['decrypt']);
  return new Uint8Array(await subtle.decrypt({ name: 'AES-CBC', iv }, aesKey, body));
}

function concat(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

/** Fetch and decrypt one media item from findMedia(). */
export async function downloadMedia({ directPath, mediaKey, kind }) {
  if (!directPath || !mediaKey) throw new Error('no download details in the message');
  const res = await fetch(`${MEDIA_HOST}${directPath}`);
  if (!res.ok) throw new Error(`download refused (${res.status})`);
  return decryptMedia(new Uint8Array(await res.arrayBuffer()), mediaKey, kind);
}

const ascii = (b, start, len) => String.fromCharCode(...b.subarray(start, start + len));
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u24 = (b, o) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

/** Audio file -> { container, codec?, channels?, inputSampleRate?, preSkip?, seconds?, bytes }. */
export function probeAudio(b) {
  const bytes = b.length;
  if (ascii(b, 0, 4) === 'OggS') return { ...probeOgg(b), bytes };
  if (ascii(b, 4, 4) === 'ftyp') return { container: 'mp4', brand: ascii(b, 8, 4).trim(), bytes };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WAVE') return { container: 'wav', bytes };
  if (ascii(b, 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return { container: 'mp3 or aac (adts)', bytes };
  if (ascii(b, 0, 4) === 'fLaC') return { container: 'flac', bytes };
  return { container: 'unknown', magic: [...b.subarray(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join(' '), bytes };
}

function probeOgg(b) {
  const out = { container: 'ogg', codec: 'unknown', pages: 0 };
  let lastGranule = 0n;
  for (let pos = 0; pos + 27 <= b.length && ascii(b, pos, 4) === 'OggS'; ) {
    const view = new DataView(b.buffer, b.byteOffset + pos + 6, 8);
    const granule = view.getBigInt64(0, true);
    const segments = b[pos + 26];
    let size = 0;
    for (let i = 0; i < segments; i++) size += b[pos + 27 + i];
    const data = pos + 27 + segments;
    if (out.pages === 0) {
      if (ascii(b, data, 8) === 'OpusHead') {
        out.codec = 'opus';
        out.channels = b[data + 9];
        out.preSkip = u16(b, data + 10);
        out.inputSampleRate = u32(b, data + 12);
      } else if (ascii(b, data + 1, 6) === 'vorbis') {
        out.codec = 'vorbis';
        out.channels = b[data + 11];
        out.sampleRate = u32(b, data + 12);
      }
    }
    if (granule > 0n) lastGranule = granule;
    out.pages++;
    pos = data + size;
  }
  if (out.codec === 'opus') out.seconds = round(Number(lastGranule - BigInt(out.preSkip)) / 48000);
  else if (out.codec === 'vorbis' && out.sampleRate) out.seconds = round(Number(lastGranule) / out.sampleRate);
  return out;
}

/** WebP file -> { animated, width, height, frames, seconds, loops, alpha, bytes }. */
export function probeWebp(b) {
  if (ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') return { format: 'not webp', bytes: b.length };
  const out = { format: 'webp', animated: false, frames: 0, seconds: 0, bytes: b.length };
  let ms = 0;
  for (let pos = 12; pos + 8 <= b.length; ) {
    const id = ascii(b, pos, 4);
    const size = u32(b, pos + 4);
    const d = pos + 8;
    if (id === 'VP8X') {
      out.animated = Boolean(b[d] & 0x02);
      out.alpha = Boolean(b[d] & 0x10);
      out.width = u24(b, d + 4) + 1;
      out.height = u24(b, d + 7) + 1;
    } else if (id === 'ANIM') {
      out.loops = u16(b, d + 4);
    } else if (id === 'ANMF') {
      out.frames++;
      ms += u24(b, d + 12);
    } else if (id === 'VP8 ' && out.width === undefined) {
      out.width = u16(b, d + 6) & 0x3fff;
      out.height = u16(b, d + 8) & 0x3fff;
      out.frames = 1;
    } else if (id === 'VP8L' && out.width === undefined) {
      const bits = u32(b, d + 1);
      out.width = (bits & 0x3fff) + 1;
      out.height = ((bits >> 14) & 0x3fff) + 1;
      out.frames = 1;
    }
    pos = d + size + (size & 1);
  }
  out.seconds = round(ms / 1000);
  return out;
}

const round = (n) => Math.round(n * 1000) / 1000;
