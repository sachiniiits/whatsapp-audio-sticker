// Teach Baileys' generated protobuf encoder two newer WhatsApp fields it doesn't have yet.
// Source: whatsmeow's proto/waE2E/WAWebProtobufsE2E.proto (generated from WhatsApp Web):
//
//   message StickerMessage { oneof audio { AudioMessage audioMessage = 26; } ... }
//   message Message        { optional FutureProofMessage audioStickerMessage = 134; ... }
//
// Baileys' static code calls `$root.proto.X.encode` at runtime, so wrapping these functions
// also covers nested encodes (e.g. the deviceSentMessage copy sent to your own devices).
import { proto } from 'baileys';

const tag = (field) => ((field << 3) | 2) >>> 0; // length-delimited
let installed = false;

export function installProtoExtensions() {
  if (installed) return;
  installed = true;

  const encodeSticker = proto.Message.StickerMessage.encode;
  proto.Message.StickerMessage.encode = function encode(m, w) {
    const writer = encodeSticker.call(this, m, w);
    if (m?.audioMessage) proto.Message.AudioMessage.encode(m.audioMessage, writer.uint32(tag(26)).fork()).ldelim();
    return writer;
  };

  const encodeMessage = proto.Message.encode;
  proto.Message.encode = function encode(m, w) {
    const writer = encodeMessage.call(this, m, w);
    if (m?.audioStickerMessage) proto.Message.FutureProofMessage.encode(m.audioStickerMessage, writer.uint32(tag(134)).fork()).ldelim();
    return writer;
  };
}
