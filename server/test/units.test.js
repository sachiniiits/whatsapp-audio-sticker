import assert from 'node:assert/strict';
import test from 'node:test';
import { proto } from 'baileys';
import { Limiter, RateLimiter } from '../src/limiter.js';
import { normalizePhone } from '../src/phone.js';
import { decodeRaw, formatRaw } from '../src/protobuf-dump.js';

test('normalizePhone accepts international formats', () => {
  assert.equal(normalizePhone('+91 98765 43210'), '919876543210');
  assert.equal(normalizePhone('0044 (20) 7946-0958'), '442079460958');
  assert.equal(normalizePhone('14155550123'), '14155550123');
});

test('normalizePhone rejects junk and national formats', () => {
  assert.equal(normalizePhone('09876543210'), null);
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizePhone('abc123456789'), null);
  assert.equal(normalizePhone(''), null);
  assert.equal(normalizePhone(undefined), null);
  assert.equal(normalizePhone('1234567890123456'), null);
});

test('decodeRaw shows fields that are unknown to the schema', () => {
  // Encode a known message, then append an unknown field #999 (varint 7).
  const known = proto.Message.encode({ stickerMessage: { mimetype: 'image/webp', isAnimated: true } }).finish();
  const unknownTag = Buffer.from([0xb8, 0x3e, 0x07]); // (999 << 3 | 0) = 7992 -> varint b8 3e
  const raw = Buffer.concat([Buffer.from(known), unknownTag]);
  const tree = decodeRaw(raw);
  assert.ok(tree.find((f) => f.field === 26), 'stickerMessage present');
  assert.deepEqual(tree.find((f) => f.field === 999), { field: 999, wire: 'varint', value: 7 });
  const text = formatRaw(tree);
  assert.match(text, /#26 \(len\)/);
  assert.match(text, /"image\/webp"/);
  // Baileys itself silently drops #999
  assert.equal(JSON.stringify(proto.Message.decode(raw).toJSON()).includes('999'), false);
});

test('Limiter caps concurrency', async () => {
  const limiter = new Limiter(2);
  let running = 0;
  let peak = 0;
  const job = () =>
    limiter.run(async () => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 20));
      running--;
    });
  await Promise.all([job(), job(), job(), job(), job()]);
  assert.equal(peak, 2);
});

test('RateLimiter allows N per window', () => {
  const rl = new RateLimiter(2, 1000);
  assert.equal(rl.take('a', 0), 0);
  assert.equal(rl.take('a', 100), 0);
  assert.ok(rl.take('a', 200) > 0);
  assert.equal(rl.take('b', 200), 0);
  assert.equal(rl.take('a', 1001), 0);
});
