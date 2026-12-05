/**
 * Normalise a user-typed phone number to the digits WhatsApp expects
 * (country code + national number, no "+", spaces or leading zeros).
 * Returns null if it can't be a valid international number.
 */
export function normalizePhone(input) {
  if (typeof input !== 'string' && typeof input !== 'number') return null;
  let digits = String(input).trim();
  // "00" international prefix -> drop it
  digits = digits.replace(/^\+/, '').replace(/[\s\-().]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) return null; // national format without country code
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

export const phoneToJid = (digits) => `${digits}@s.whatsapp.net`;
