import fs from 'node:fs/promises';
import { generateMessageIDV2, prepareWAMessageMedia } from 'baileys';
import { computeWaveform } from '../media.js';
import { installProtoExtensions } from './proto-ext.js';

installProtoExtensions();

/**
 * How the sound travels with the sticker:
 *   embedded       stickerMessage { ...sticker, audioMessage (field 26) }        (default)
 *   audio-sticker  audioStickerMessage (field 134) { message: { stickerMessage { ...sticker, audioMessage } } }
 *   associated     sticker, then an audio message linked via MessageAssociation (older guess)
 *   voice-note     sticker, then a normal voice note (always plays, separate bubble)
 *   sticker-only   no audio
 */
export const AUDIO_MODES = ['embedded', 'audio-sticker', 'associated', 'voice-note', 'sticker-only'];

/** Upload media to WhatsApp and return the proto content (e.g. { stickerMessage }) without sending. */
async function upload(sock, content, logger) {
  return prepareWAMessageMedia(content, {
    upload: sock.waUploadToServer,
    logger,
    mediaUploadTimeoutMs: 60_000,
  });
}

/**
 * Relay raw content. We deliberately skip generateWAMessageFromContent: it runs the content
 * through proto.fromObject, which would strip the fields Baileys doesn't know about.
 */
async function relay(sock, jid, content) {
  const messageId = generateMessageIDV2(sock.user?.id);
  await sock.relayMessage(jid, content, { messageId });
  return { key: { remoteJid: jid, fromMe: true, id: messageId } };
}

async function buildAudioContent(sock, audioPath, { seconds, ptt, logger }) {
  const audio = await fs.readFile(audioPath);
  let waveform;
  try {
    waveform = await computeWaveform(audioPath);
  } catch {
    waveform = undefined;
  }
  return upload(
    sock,
    {
      audio,
      mimetype: 'audio/ogg; codecs=opus',
      ptt,
      seconds: Math.max(1, Math.round(seconds)),
      waveform,
    },
    logger,
  );
}

/** Build the outgoing content for a mode. Exported for tests. */
export function buildStickerContent(stickerMessage, audioMessage, mode) {
  if (mode === 'embedded' && audioMessage) return { stickerMessage: { ...stickerMessage, audioMessage } };
  if (mode === 'audio-sticker' && audioMessage) {
    return { audioStickerMessage: { message: { stickerMessage: { ...stickerMessage, audioMessage } } } };
  }
  return { stickerMessage };
}

export async function sendSoundSticker(sock, jid, { webpPath, audioPath, seconds, mode, associationType, ptt = true, logger, onProgress = () => {} }) {
  if (!AUDIO_MODES.includes(mode)) throw new Error(`Unknown AUDIO_MODE "${mode}"`);
  const withAudio = Boolean(audioPath) && mode !== 'sticker-only';
  const audioInside = mode === 'embedded' || mode === 'audio-sticker';

  onProgress('upload', 'Uploading the sticker to WhatsApp…');
  const sticker = await fs.readFile(webpPath);
  const stickerContent = await upload(sock, { sticker, mimetype: 'image/webp' }, logger);
  const stickerMessage = { ...stickerContent.stickerMessage, isAnimated: true, width: 512, height: 512 };

  let audioMessage = null;
  if (withAudio) {
    onProgress('audio', 'Uploading the sound…');
    audioMessage = (await buildAudioContent(sock, audioPath, { seconds, ptt, logger })).audioMessage;
  }

  onProgress('send', 'Sending the sticker…');
  const stickerMsg = await relay(sock, jid, buildStickerContent(stickerMessage, audioInside ? audioMessage : null, mode));
  const result = { stickerId: stickerMsg.key.id, audioId: null, mode };
  if (!withAudio || audioInside) return result;

  let audioMsg;
  if (mode === 'associated') {
    audioMsg = await relay(sock, jid, {
      associatedChildMessage: {
        message: {
          audioMessage,
          messageContextInfo: {
            messageAssociation: { associationType, parentMessageKey: stickerMsg.key },
          },
        },
      },
    });
  } else {
    audioMsg = await relay(sock, jid, { audioMessage });
  }
  result.audioId = audioMsg.key.id;
  return result;
}
