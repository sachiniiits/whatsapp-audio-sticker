import { generateMessageIDV2 } from 'baileys';
import { prepareMedia } from './media.js';
import { installProtoExtensions } from './proto-ext.js';

installProtoExtensions();

/**
 * How the sound travels with the sticker:
 *   embedded       stickerMessage { ...sticker, audioMessage (field 26) }   (default, confirmed working)
 *   audio-sticker  audioStickerMessage (field 134) wrapping the same sticker
 *   voice-note     sticker, then a normal voice note (separate bubble)
 * Override for testing with localStorage.setItem('ss-audio-mode', '<mode>').
 */
export const AUDIO_MODES = ['embedded', 'audio-sticker', 'voice-note'];
export const audioMode = () => {
  const m = localStorage.getItem('ss-audio-mode');
  return AUDIO_MODES.includes(m) ? m : 'embedded';
};

export function buildStickerContent(stickerMessage, audioMessage, mode) {
  if (mode === 'embedded' && audioMessage) return { stickerMessage: { ...stickerMessage, audioMessage } };
  if (mode === 'audio-sticker' && audioMessage) {
    return { audioStickerMessage: { message: { stickerMessage: { ...stickerMessage, audioMessage } } } };
  }
  return { stickerMessage };
}

// Relay raw content (Baileys' message generators would strip the newer fields).
async function relay(sock, jid, content) {
  const messageId = generateMessageIDV2(sock.user?.id);
  await sock.relayMessage(jid, content, { messageId });
  return messageId;
}

export async function sendSoundSticker(sock, jid, { webp, audio, seconds, waveform, onProgress = () => {} }) {
  const mode = audioMode();
  onProgress('upload', 'Uploading the sticker to WhatsApp…');
  const stickerMessage = {
    ...(await prepareMedia(sock, webp, 'sticker')),
    mimetype: 'image/webp',
    isAnimated: true,
    width: 512,
    height: 512,
    stickerSentTs: Date.now(),
  };

  let audioMessage = null;
  if (audio) {
    onProgress('audio', 'Uploading the sound…');
    audioMessage = {
      ...(await prepareMedia(sock, audio, 'audio')),
      mimetype: 'audio/ogg; codecs=opus',
      seconds: Math.max(1, Math.round(seconds)),
      ptt: true,
      waveform,
    };
  }

  onProgress('send', 'Sending the sticker…');
  const inside = mode === 'embedded' || mode === 'audio-sticker';
  const stickerId = await relay(sock, jid, buildStickerContent(stickerMessage, inside ? audioMessage : null, mode));
  if (audioMessage && mode === 'voice-note') await relay(sock, jid, { audioMessage });
  return { stickerId, mode };
}
