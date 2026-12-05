// Mirrors server/src/phone.js so the button only unlocks for numbers the server accepts.
export function normalizePhone(input) {
  let digits = String(input || '').trim().replace(/^\+/, '').replace(/[\s\-().]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) return null;
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

export function phoneState(value) {
  const trimmed = value.trim();
  if (!trimmed) return { valid: false, error: null };
  if (/[^\d\s+\-().]/.test(trimmed)) return { valid: false, error: 'Use digits only, starting with the country code.' };
  const digits = normalizePhone(trimmed);
  if (!digits) {
    const raw = trimmed.replace(/\D/g, '');
    if (raw.startsWith('0') && !raw.startsWith('00')) return { valid: false, error: 'Start with the country code instead of 0.' };
    return { valid: false, error: 'Enter 8 to 15 digits, starting with the country code.' };
  }
  return { valid: true, digits };
}

export const MAX_UPLOAD_MB = 100;
export const MAX_SECONDS = 25;

export function videoState(file) {
  if (!file) return { valid: false, error: null };
  const looksLikeVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|m4v|3gp)$/i.test(file.name);
  if (!looksLikeVideo) return { valid: false, error: 'That isn’t a video. Choose an MP4, MOV or WebM file.' };
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return { valid: false, error: `That video is over ${MAX_UPLOAD_MB} MB. Trim it or pick a shorter one.` };
  return { valid: true, error: null };
}

export const formatMb = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
export const formatSeconds = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s * 10) / 10} s`);
