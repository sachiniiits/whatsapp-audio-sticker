import fs from 'node:fs';
import path from 'node:path';

const MAX_SENDS = 2000;
export const FEEDBACK_RESULTS = ['sound', 'no-sound', 'not-received'];
export const FEEDBACK_DEVICES = ['android', 'iphone', 'web', 'unknown'];

/**
 * Tiny JSON-file store for usage records: visit count, per-send outcome and feedback.
 * Phone numbers are never stored.
 */
export class StatsStore {
  constructor(dataDir) {
    this.file = path.join(dataDir, 'stats.json');
    fs.mkdirSync(dataDir, { recursive: true });
    this.data = { visits: 0, sends: [] };
    try {
      this.data = { ...this.data, ...JSON.parse(fs.readFileSync(this.file, 'utf8')) };
    } catch {
      /* first run */
    }
    this.timer = null;
  }

  save() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
      fs.renameSync(tmp, this.file);
    }, 500);
    this.timer.unref?.();
  }

  flush() {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
  }

  addVisit() {
    this.data.visits += 1;
    this.save();
    return this.data.visits;
  }

  recordSend(record) {
    this.data.sends.push({ at: new Date().toISOString(), ...record });
    if (this.data.sends.length > MAX_SENDS) this.data.sends.splice(0, this.data.sends.length - MAX_SENDS);
    this.save();
  }

  recordFeedback(sendId, result, device) {
    const send = this.data.sends.find((s) => s.sendId === sendId);
    if (!send) return false;
    send.feedback = { result, device, at: new Date().toISOString() };
    this.save();
    return true;
  }

  summary() {
    const sends = this.data.sends;
    const ok = sends.filter((s) => s.ok);
    const fb = sends.filter((s) => s.feedback);
    const count = (key) => fb.filter((s) => s.feedback.result === key).length;
    return {
      visits: this.data.visits,
      sends: sends.length,
      succeeded: ok.length,
      failed: sends.length - ok.length,
      avgProcessingMs: ok.length ? Math.round(ok.reduce((a, s) => a + (s.ms || 0), 0) / ok.length) : 0,
      feedback: { total: fb.length, sound: count('sound'), noSound: count('no-sound'), notReceived: count('not-received') },
    };
  }
}
