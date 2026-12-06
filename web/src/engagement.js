// When to show the "Enjoying it? Star us on GitHub" note after a successful send.
// Rules: only after a send; never again once they tap Star; "Not now" waits 21 days AND
// 3 more successful sends; at most once per visit; if ignored, wait 7 days.
export const REPO_URL = 'https://github.com/sachiniiits/whatsapp-audio-sticker';
export const ISSUES_URL = `${REPO_URL}/issues/new`;

const KEY = 'ss-engage';
const DAY = 24 * 60 * 60 * 1000;
export const SNOOZE_DAYS = 21;
export const SENDS_AFTER_SNOOZE = 3;
export const IGNORE_DAYS = 7;

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

export function createEngagement({ storage, now = () => Date.now() } = {}) {
  let store = storage;
  if (!store) {
    try {
      store = window.localStorage;
      store.getItem(KEY);
    } catch {
      store = memoryStorage();
    }
  }
  let askedThisVisit = false;
  const read = () => {
    try {
      return { starred: false, snoozeUntil: 0, sendsSinceSnooze: 0, lastShownAt: null, ...JSON.parse(store.getItem(KEY) || '{}') };
    } catch {
      return { starred: false, snoozeUntil: 0, sendsSinceSnooze: 0, lastShownAt: null };
    }
  };
  const write = (state) => {
    try {
      store.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked */
    }
  };

  return {
    /** Call after every successful send; returns true if the note should appear now. */
    afterSend() {
      const s = read();
      s.sendsSinceSnooze += 1;
      const t = now();
      let ask = !s.starred && !askedThisVisit;
      if (ask && s.snoozeUntil && (t < s.snoozeUntil || s.sendsSinceSnooze < SENDS_AFTER_SNOOZE)) ask = false;
      if (ask && s.lastShownAt !== null && t - s.lastShownAt < IGNORE_DAYS * DAY) ask = false;
      if (ask) {
        askedThisVisit = true;
        s.lastShownAt = t;
      }
      write(s);
      return ask;
    },
    starred() {
      write({ ...read(), starred: true });
    },
    notNow() {
      write({ ...read(), snoozeUntil: now() + SNOOZE_DAYS * DAY, sendsSinceSnooze: 0 });
    },
    state: read,
  };
}

export const engagement = createEngagement();
