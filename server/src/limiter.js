/** Run at most `max` async jobs at once; the rest wait in FIFO order. */
export class Limiter {
  constructor(max) {
    this.max = Math.max(1, max);
    this.active = 0;
    this.queue = [];
  }

  get waiting() {
    return this.queue.length;
  }

  async run(fn, onQueued) {
    if (this.active >= this.max) {
      onQueued?.(this.queue.length + 1);
      await new Promise((resolve) => this.queue.push(resolve));
    }
    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      this.queue.shift()?.();
    }
  }
}

/** Sliding-window counter: allow `limit` hits per `windowMs` per key. */
export class RateLimiter {
  constructor(limit, windowMs) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.hits = new Map();
  }

  /** Returns 0 if allowed (and records the hit), otherwise ms until the next slot frees up. */
  take(key, now = Date.now()) {
    const list = (this.hits.get(key) || []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.limit) {
      this.hits.set(key, list);
      return this.windowMs - (now - list[0]);
    }
    list.push(now);
    this.hits.set(key, list);
    return 0;
  }
}
