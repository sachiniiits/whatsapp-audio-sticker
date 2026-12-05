// WhatsApp media encryption + upload, done in the browser with WebCrypto.
// Same scheme Baileys uses: HKDF-expand a random 32-byte media key into iv/cipherKey/macKey,
// AES-256-CBC encrypt, append the first 10 bytes of HMAC-SHA256(iv + ciphertext).
// WhatsApp's media hosts allow cross-origin uploads, so this needs no server.
import { Buffer } from 'buffer';
import { encodeBase64EncodedStringForUpload, getMediaKeys, MEDIA_PATH_MAP } from 'baileys';

const subtle = globalThis.crypto.subtle;
const sha256 = async (data) => new Uint8Array(await subtle.digest('SHA-256', data));

export async function encryptMedia(plain, mediaType) {
  const mediaKey = globalThis.crypto.getRandomValues(new Uint8Array(32));
  const { iv, cipherKey, macKey } = await getMediaKeys(Buffer.from(mediaKey), mediaType);
  const aesKey = await subtle.importKey('raw', cipherKey, { name: 'AES-CBC' }, false, ['encrypt']);
  const encrypted = new Uint8Array(await subtle.encrypt({ name: 'AES-CBC', iv }, aesKey, plain));
  const hmacKey = await subtle.importKey('raw', macKey, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signed = new Uint8Array(await subtle.sign('HMAC', hmacKey, Buffer.concat([iv, encrypted])));
  const body = Buffer.concat([encrypted, signed.subarray(0, 10)]);
  return {
    body,
    mediaKey: Buffer.from(mediaKey),
    fileSha256: Buffer.from(await sha256(plain)),
    fileEncSha256: Buffer.from(await sha256(body)),
    fileLength: plain.byteLength,
  };
}

/** Upload an encrypted body to WhatsApp's media servers. Returns { url, directPath }. */
export async function uploadMedia(sock, body, fileEncSha256, mediaType) {
  let info = await sock.refreshMediaConn(false);
  const token = encodeBase64EncodedStringForUpload(fileEncSha256.toString('base64'));
  let lastError = null;
  for (const { hostname } of info.hosts) {
    const url = `https://${hostname}${MEDIA_PATH_MAP[mediaType]}/${token}?auth=${encodeURIComponent(info.auth)}&token=${token}`;
    try {
      const res = await fetch(url, { method: 'POST', body, headers: { 'Content-Type': 'application/octet-stream' } });
      const json = await res.json().catch(() => ({}));
      if (json.url || json.direct_path) return { url: json.url, directPath: json.direct_path };
      lastError = new Error(`upload refused (${res.status})`);
      info = await sock.refreshMediaConn(true);
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`Couldn't upload to WhatsApp: ${lastError?.message || 'no media host available'}`);
}

/** Encrypt + upload, returning the fields every media message needs. */
export async function prepareMedia(sock, plain, mediaType) {
  const enc = await encryptMedia(plain, mediaType);
  const { url, directPath } = await uploadMedia(sock, enc.body, enc.fileEncSha256, mediaType);
  return {
    url,
    directPath,
    mediaKey: enc.mediaKey,
    fileSha256: enc.fileSha256,
    fileEncSha256: enc.fileEncSha256,
    fileLength: enc.fileLength,
    mediaKeyTimestamp: Math.floor(Date.now() / 1000),
  };
}
