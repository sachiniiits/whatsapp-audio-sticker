import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { computeWaveform, convertToSoundSticker, FFMPEG, MediaError, probe } from '../src/media.js';

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'sound-sticker-test-'));
test.after(() => fs.rm(tmp, { recursive: true, force: true }));

function makeVideo(name, { size = '640x360', seconds = 4, audio = true, source = 'testsrc2' } = {}) {
  const out = path.join(tmp, name);
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `${source}=size=${size}:rate=30:duration=${seconds}`];
  if (audio) args.push('-f', 'lavfi', '-i', `sine=frequency=440:duration=${seconds}`);
  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p');
  if (audio) args.push('-c:a', 'aac', '-shortest');
  args.push(out);
  const r = spawnSync(FFMPEG, args);
  assert.equal(r.status, 0, r.stderr?.toString());
  return out;
}

function webpInfo(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  assert.equal(buf.toString('ascii', 12, 16), 'VP8X');
  const flags = buf[20];
  const width = 1 + buf.readUIntLE(24, 3);
  const height = 1 + buf.readUIntLE(27, 3);
  return { width, height, animated: Boolean(flags & 0x02), alpha: Boolean(flags & 0x10) };
}

test('converts a landscape clip with sound into a 512x512 animated sticker under 500 KB', async () => {
  const input = makeVideo('landscape.mp4');
  const stages = [];
  const result = await convertToSoundSticker(input, path.join(tmp, 'out-a'), { onProgress: (s) => stages.push(s) });
  const buf = await fs.readFile(result.webpPath);
  assert.ok(buf.length <= 500 * 1024);
  assert.deepEqual(webpInfo(buf), { width: 512, height: 512, animated: true, alpha: true });
  assert.ok(result.hasAudio);
  const audio = await probe(result.audioPath).catch(() => null);
  // probe() requires a video stream, so check the audio container directly instead
  assert.equal(audio, null);
  const ogg = await fs.readFile(result.audioPath);
  assert.equal(ogg.toString('ascii', 0, 4), 'OggS');
  assert.ok(stages.includes('encode'));
  const waveform = await computeWaveform(result.audioPath);
  assert.equal(waveform.length, 64);
  assert.ok(Math.max(...waveform) === 100);
});

test('silent video gives a sticker without audio', async () => {
  const input = makeVideo('silent.mp4', { audio: false, seconds: 2 });
  const result = await convertToSoundSticker(input, path.join(tmp, 'out-b'));
  assert.equal(result.hasAudio, false);
  assert.equal(result.audioPath, null);
});

test('long clips are trimmed to the max length', async () => {
  const input = makeVideo('long.mp4', { size: '320x240', seconds: 6 });
  const result = await convertToSoundSticker(input, path.join(tmp, 'out-c'), { maxSeconds: 3 });
  assert.equal(result.trimmed, true);
  assert.equal(result.seconds, 3);
});

test('walks down the fps ladder and fails cleanly when nothing fits', async () => {
  const input = makeVideo('noise.mp4', { size: '512x512', seconds: 3, source: 'testsrc' });
  await assert.rejects(
    convertToSoundSticker(input, path.join(tmp, 'out-d'), { maxBytes: 2 * 1024 }),
    (err) => err instanceof MediaError && /lowest setting/.test(err.message),
  );
});

test('rejects files that are not videos', async () => {
  const bogus = path.join(tmp, 'bogus.mp4');
  await fs.writeFile(bogus, 'not a video');
  await assert.rejects(convertToSoundSticker(bogus, path.join(tmp, 'out-e')), MediaError);
});
