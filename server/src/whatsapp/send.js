import fs from 'node:fs/promises';
import { generateWAMessageFromContent, prepareWAMessageMedia } from 'baileys';
import { computeWaveform } from '../media.js';

export const AUDIO_MODES = ['associated', 'voice-note', 'sticker-only'];

/**
 * Upload a media buffer to WhatsApp's media servers and return the proto content
 * (e.g. { stickerMessage: {...} }) without sending it.
 */
async function upload(sock, content, logger) {
  return prepareWAMessageMedia(content, {
    upload: sock.waUploadToServer,
    logger,
    mediaUploadTimeoutMs: 60_000,
  });
}

async function relay(sock, jid, content) {
  const msg = generateWAMessageFromContent(jid, content, { userJid: sock.user.id });
  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id });
  return msg;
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

/**
 * Send an animated sticker plus its sound.
 *
 * mode "associated": the sticker is sent first, then the audio is sent as an
 * associatedChildMessage whose messageContextInfo.messageAssociation points back at the
 * sticker (the same envelope WhatsApp uses for album children / HD dual uploads). Clients
 * that understand the association render the audio as part of the sticker; others ignore it.
 * The exact associationType is configurable because it has to be confirmed by capturing a
 * genuine sound sticker (scripts/capture.js).
 *
 * mode "voice-note": sticker followed by an ordinary voice note. Always plays, everywhere.
 */
export async function sendSoundSticker(sock, jid, { webpPath, audioPath, seconds, mode, associationType, ptt = true, logger, onProgress = () => {} }) {
  if (!AUDIO_MODES.includes(mode)) throw new Error(`Unknown AUDIO_MODE "${mode}"`);

  onProgress('upload', 'Uploading the sticker to WhatsApp…');
  const sticker = await fs.readFile(webpPath);
  const stickerContent = await upload(sock, { sticker, mimetype: 'image/webp' }, logger);
  stickerContent.stickerMessage.isAnimated = true;
  stickerContent.stickerMessage.width = 512;
  stickerContent.stickerMessage.height = 512;

  onProgress('send', 'Sending the sticker…');
  const stickerMsg = await relay(sock, jid, stickerContent);
  const result = { stickerId: stickerMsg.key.id, audioId: null, mode };

  if (!audioPath || mode === 'sticker-only') return result;

  onProgress('audio', 'Attaching the sound…');
  const audioContent = await buildAudioContent(sock, audioPath, { seconds, ptt, logger });

  let audioMsg;
  if (mode === 'associated') {
    audioMsg = await relay(sock, jid, {
      associatedChildMessage: {
        message: {
          ...audioContent,
          messageContextInfo: {
            messageAssociation: {
              associationType,
              parentMessageKey: stickerMsg.key,
            },
          },
        },
      },
    });
  } else {
    audioMsg = await relay(sock, jid, audioContent);
  }
  result.audioId = audioMsg.key.id;
  return result;
}
