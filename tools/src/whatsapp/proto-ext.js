// Teach Baileys' generated protobuf encoder two newer WhatsApp fields it doesn't have yet.
// Source: whatsmeow's proto/waE2E/WAWebProtobufsE2E.proto (generated from WhatsApp Web):
//
//   message StickerMessage { oneof audio { AudioMessage audioMessage = 26; } ... }
//   message Message        { optional FutureProofMessage audioStickerMessage = 134; ... }
//
// Baileys' static code calls `$root.proto.X.encode` at runtime, so wrapping these functions
// also covers nested encodes (e.g. the deviceSentMessage copy sent to your own devices).
import { proto } from 'baileys';

const STICKER_AUDIO_FIELD = 26;
const AUDIO_STICKER_MESSAGE_FIELD = 134;
const LEN = 2; // wire type: length-delimited

const tag = (field) => ((field << 3) | LEN) >>> 0;

let installed = false;

export function installProtoExtensions() {
  if (installed) return;
  installed = true;

  const encodeSticker = proto.Message.StickerMessage.encode;
  proto.Message.StickerMessage.encode = function encode(m, w) {
    const writer = encodeSticker.call(this, m, w);
    if (m?.audioMessage) {
      proto.Message.AudioMessage.encode(m.audioMessage, writer.uint32(tag(STICKER_AUDIO_FIELD)).fork()).ldelim();
    }
    return writer;
  };

  const encodeMessage = proto.Message.encode;
  proto.Message.encode = function encode(m, w) {
    const writer = encodeMessage.call(this, m, w);
    if (m?.audioStickerMessage) {
      proto.Message.FutureProofMessage.encode(m.audioStickerMessage, writer.uint32(tag(AUDIO_STICKER_MESSAGE_FIELD)).fork()).ldelim();
    }
    return writer;
  };
}

export const FIELDS = { STICKER_AUDIO_FIELD, AUDIO_STICKER_MESSAGE_FIELD };
