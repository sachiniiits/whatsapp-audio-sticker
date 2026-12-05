import assert from 'node:assert/strict';
import test from 'node:test';
import { proto } from 'baileys';
import { decodeRaw } from '../src/protobuf-dump.js';
import { buildStickerContent } from '../src/whatsapp/send.js';

const sticker = { mimetype: 'image/webp', isAnimated: true, width: 512, height: 512 };
const audio = { mimetype: 'audio/ogg; codecs=opus', seconds: 5, ptt: true };
const field = (tree, n) => tree.find((f) => f.field === n);

test('embedded mode puts the audio inside the sticker (StickerMessage field 26)', () => {
  const bytes = Buffer.from(proto.Message.encode(buildStickerContent(sticker, audio, 'embedded')).finish());
  const stickerMsg = field(decodeRaw(bytes), 26); // Message.stickerMessage = 26
  assert.ok(stickerMsg?.message, 'stickerMessage present');
  const inner = field(stickerMsg.message, 26); // StickerMessage.audioMessage = 26
  assert.ok(inner?.message, 'audioMessage nested in the sticker');
  assert.equal(field(inner.message, 2).string, 'audio/ogg; codecs=opus');
  assert.equal(field(inner.message, 5).value, 5);
  assert.equal(field(stickerMsg.message, 13).value, 1, 'isAnimated kept');
});

test('audio-sticker mode wraps it in Message field 134', () => {
  const bytes = Buffer.from(proto.Message.encode(buildStickerContent(sticker, audio, 'audio-sticker')).finish());
  const tree = decodeRaw(bytes);
  assert.equal(field(tree, 26), undefined, 'no top-level stickerMessage');
  const wrapper = field(tree, 134);
  const innerMessage = field(wrapper.message, 1); // FutureProofMessage.message
  const stickerMsg = field(innerMessage.message, 26);
  assert.ok(field(stickerMsg.message, 26)?.message, 'audio inside the wrapped sticker');
});

test('the extension also applies to the deviceSentMessage copy for your own devices', () => {
  const content = buildStickerContent(sticker, audio, 'embedded');
  const bytes = Buffer.from(proto.Message.encode({ deviceSentMessage: { destinationJid: '1@s.whatsapp.net', message: content } }).finish());
  const dsm = field(decodeRaw(bytes), 31); // Message.deviceSentMessage = 31
  const stickerMsg = field(field(dsm.message, 2).message, 26);
  assert.ok(field(stickerMsg.message, 26)?.message);
});

test('without audio the sticker is unchanged', () => {
  assert.deepEqual(buildStickerContent(sticker, null, 'embedded'), { stickerMessage: sticker });
});
