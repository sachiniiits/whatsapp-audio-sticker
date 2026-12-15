// Tests for the browser diagnostics page's pure logic (web/src/diag/). It has no
// dependencies, so it runs here under Node next to the other tests.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { getMediaKeys, proto } from 'baileys';
import ffmpegPath from 'ffmpeg-static';
import { buildStickerContent } from '../src/whatsapp/send.js';
import { decryptMedia, probeAudio, probeWebp } from '../../web/src/diag/media-probe.js';
import { containsBytes, describeMessage, findMedia, isWorthReporting } from '../../web/src/diag/wire.js';

const sticker = {
  url: 'https://mmg.whatsapp.net/v/t62/secret-sticker.enc?oh=abc',
  directPath: '/v/t62/secret-sticker.enc?oh=abc',
  mediaKey: Buffer.alloc(32, 7),
  fileSha256: Buffer.alloc(32, 1),
  fileEncSha256: Buffer.alloc(32, 2),
  mimetype: 'image/webp',
  isAnimated: true,
  width: 512,
  height: 512,
  contextInfo: { participant: '919876543210@s.whatsapp.net', quotedMessage: { conversation: 'private words' } },
};
const audio = {
  url: 'https://mmg.whatsapp.net/v/t62/secret-audio.enc',
  directPath: '/v/t62/secret-audio.enc',
  mediaKey: Buffer.alloc(32, 9),
  fileSha256: Buffer.alloc(32, 3),
  mimetype: 'audio/ogg; codecs=opus',
  seconds: 5,
  ptt: true,
  waveform: Buffer.alloc(64, 50),
};

const encode = (message) => new Uint8Array(proto.Message.encode(message).finish());
const selfCopy = (content) =>
  encode({
    deviceSentMessage: { destinationJid: '919876543210@s.whatsapp.net', message: content },
    messageContextInfo: { messageSecret: Buffer.alloc(32, 5) },
  });

test('finds the sticker and its embedded sound inside the copy sent to your own devices', () => {
  const media = findMedia(selfCopy(buildStickerContent(sticker, audio, 'embedded')));
  assert.deepEqual(
    media.map((m) => [m.kind, m.path.join(' > ')]),
    [
      ['sticker', 'deviceSentMessage > message > stickerMessage'],
      ['audio', 'deviceSentMessage > message > stickerMessage > audioMessage'],
    ],
  );
  assert.equal(media[0].directPath, sticker.directPath);
  assert.deepEqual([...media[1].mediaKey], [...audio.mediaKey]);
  assert.equal(media[1].mimetype, 'audio/ogg; codecs=opus');
});

test('finds a sticker wrapped in audioStickerMessage (field 134)', () => {
  const media = findMedia(encode(buildStickerContent(sticker, audio, 'audio-sticker')));
  assert.equal(media[0].path.join(' > '), 'audioStickerMessage > message > stickerMessage');
  assert.equal(media[1].kind, 'audio');
});

test('the report shows the structure but no links, keys, numbers or text', () => {
  const report = describeMessage(selfCopy(buildStickerContent(sticker, audio, 'embedded')));
  for (const secret of ['secret-sticker', 'secret-audio', 'mmg.whatsapp.net', '919876543210', 'private words', 'oh=abc']) {
    assert.ok(!report.includes(secret), `report leaks ${secret}`);
  }
  assert.match(report, /#26 stickerMessage/);
  assert.match(report, /#26 audioMessage/);
  assert.match(report, /#5 mimetype: "image\/webp"/);
  assert.match(report, /#2 mimetype: "audio\/ogg; codecs=opus"/);
  assert.match(report, /#6 PTT: 1/);
  assert.match(report, /#5 seconds: 5/);
  assert.match(report, /#4 mediaKey: <32 bytes>/);
  assert.match(report, /#1 URL: <removed>/);
  assert.match(report, /#17 contextInfo/);
  assert.match(report, /#3 messageSecret: <32 bytes>/);
});

test('fields the app does not know yet are listed by number', () => {
  // StickerMessage with an extra field 99 (varint 3) and field 98 holding a short string.
  const stickerBytes = proto.Message.StickerMessage.encode({ mimetype: 'image/webp' }).uint32((99 << 3) | 0).uint32(3)
    .uint32((98 << 3) | 2).string('audio/mp4').finish();
  const message = new Uint8Array([0xd2, 0x01, stickerBytes.length, ...stickerBytes]); // Message field 26 (tag 210, a 2-byte varint)
  const report = describeMessage(message);
  assert.match(report, /#99 \(unknown\): 3/);
  assert.match(report, /#98 \(unknown\): "audio\/mp4"/);
});

test('plain texts are not worth reporting, stickers and unknown types are', () => {
  assert.equal(isWorthReporting(encode({ conversation: 'hi' })), false);
  assert.equal(isWorthReporting(selfCopy({ extendedTextMessage: { text: 'hi' } })), false);
  assert.equal(isWorthReporting(selfCopy(buildStickerContent(sticker, audio, 'embedded'))), true);
  assert.equal(isWorthReporting(new Uint8Array([0xe8, 0x08, 0x01])), true); // unknown field 141 (varint tag 1128), value 1
});

test('containsBytes finds a hash inside a raw message', () => {
  const raw = selfCopy(buildStickerContent(sticker, audio, 'embedded'));
  assert.equal(containsBytes(raw, audio.fileSha256), true);
  assert.equal(containsBytes(raw, Buffer.alloc(32, 0xee)), false);
});

test('decryptMedia reverses WhatsApp media encryption', async () => {
  const plain = crypto.randomBytes(1000);
  const mediaKey = crypto.randomBytes(32);
  const { iv, cipherKey, macKey } = await getMediaKeys(mediaKey, 'audio');
  const cipher = crypto.createCipheriv('aes-256-cbc', cipherKey, iv);
  const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
  const mac = crypto.createHmac('sha256', macKey).update(Buffer.concat([iv, enc])).digest().subarray(0, 10);
  const out = await decryptMedia(new Uint8Array(Buffer.concat([enc, mac])), new Uint8Array(mediaKey), 'audio');
  assert.deepEqual(Buffer.from(out), plain);

  const tampered = Buffer.concat([enc, Buffer.alloc(10)]);
  await assert.rejects(() => decryptMedia(new Uint8Array(tampered), new Uint8Array(mediaKey), 'audio'), /check failed/);
});

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'diag-test-'));
const ffmpeg = (args) => {
  const r = spawnSync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
  assert.equal(r.status, 0, r.stderr?.toString());
};

test('probeAudio reads an Ogg Opus file: channels, rate and length', () => {
  const file = path.join(tmp, 'a.ogg');
  ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '48k', file]);
  const info = probeAudio(new Uint8Array(fs.readFileSync(file)));
  assert.equal(info.container, 'ogg');
  assert.equal(info.codec, 'opus');
  assert.equal(info.channels, 1);
  assert.equal(info.inputSampleRate, 48000);
  assert.ok(Math.abs(info.seconds - 3) < 0.05, `seconds ${info.seconds}`);
});

test('probeAudio names other containers', () => {
  const file = path.join(tmp, 'a.m4a');
  ffmpeg(['-f', 'lavfi', '-i', 'sine=duration=1', '-c:a', 'aac', file]);
  assert.equal(probeAudio(new Uint8Array(fs.readFileSync(file))).container, 'mp4');
});

test('probeWebp reads an animated WebP: size, frames and length', () => {
  const file = path.join(tmp, 's.webp');
  ffmpeg(['-f', 'lavfi', '-i', 'testsrc=size=512x512:rate=10:duration=2', '-c:v', 'libwebp', '-loop', '0', file]);
  const info = probeWebp(new Uint8Array(fs.readFileSync(file)));
  assert.equal(info.animated, true);
  assert.equal(info.width, 512);
  assert.equal(info.height, 512);
  assert.equal(info.frames, 20);
  assert.ok(Math.abs(info.seconds - 2) < 0.05, `seconds ${info.seconds}`);
  assert.equal(info.loops, 0);
});
