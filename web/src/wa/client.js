// One linked-device WhatsApp connection living in this browser tab.
//   disconnected -> connecting -> qr -> connected   (or error)
import makeWASocket, { Browsers, DisconnectReason, fetchLatestBaileysVersion } from 'baileys';
import { clearAuthState, hasSavedLogin, loadAuthState } from './auth-store.js';

const quietLogger = {
  level: 'warn',
  child() {
    return this;
  },
  trace() {},
  debug() {},
  info() {},
  warn: (...a) => console.warn('[whatsapp]', ...a),
  error: (...a) => console.error('[whatsapp]', ...a),
  fatal: (...a) => console.error('[whatsapp]', ...a),
};

// Device identity sent to WhatsApp. QR linking accepts our own name, but linking with a code
// only works with a real browser identity (Baileys issue #2306: Browsers.ubuntu('Chrome')).
// The identity used when linking is remembered so later reconnects present the same device.
const BROWSER_KEY = 'ss-wa-browser';
const QR_BROWSER = Browsers.appropriate('WhatsApp Audio Stickers');
const CODE_BROWSER = Browsers.ubuntu('Chrome');
const savedBrowser = () => {
  try {
    const b = JSON.parse(localStorage.getItem(BROWSER_KEY));
    return Array.isArray(b) && b.length === 3 ? b : null;
  } catch {
    return null;
  }
};
const saveBrowser = (b) => {
  try {
    if (b) localStorage.setItem(BROWSER_KEY, JSON.stringify(b));
    else localStorage.removeItem(BROWSER_KEY);
  } catch {
    /* private mode */
  }
};

let cachedVersion;
async function waVersion() {
  if (cachedVersion !== undefined) return cachedVersion;
  try {
    cachedVersion = (await fetchLatestBaileysVersion()).version;
  } catch {
    cachedVersion = null; // use Baileys' built-in default
  }
  return cachedVersion;
}

class WhatsAppClient extends EventTarget {
  constructor() {
    super();
    this.sock = null;
    this.status = { state: 'disconnected', message: 'WhatsApp is not linked.', savedLogin: false };
    this.qr = '';
    this.pairingCode = '';
    this.pairingNumber = null; // set = link with phone number (pairing code) instead of QR
    this.pairingSock = null;
    this.closedByUser = false;
    this.reconnectAttempts = 0;
  }

  get connected() {
    return this.status.state === 'connected';
  }

  setStatus(state, message, extra = {}) {
    this.status = { ...this.status, state, message, ...extra };
    this.dispatchEvent(new CustomEvent('change'));
  }

  setQr(qr) {
    this.qr = qr;
    this.dispatchEvent(new CustomEvent('change'));
  }

  setPairingCode(code) {
    this.pairingCode = code;
    this.dispatchEvent(new CustomEvent('change'));
  }

  /** On page load: reconnect a login saved on this device. */
  async restore() {
    if (await hasSavedLogin()) {
      this.status.savedLogin = true;
      await this.connect();
    }
  }

  /**
   * Start linking. Pass { pairingNumber: '919876543210' } to get an 8-character code to type
   * into WhatsApp (needed when this page is open on the same phone), or {} for a QR code.
   * Internal reconnects call connect() with no options and keep the current mode.
   */
  async connect(options) {
    if (this.sock && ['connecting', 'qr', 'pairing', 'connected'].includes(this.status.state)) return;
    let freshLink = false;
    if (options) {
      this.pairingNumber = options.pairingNumber || null;
      this.setPairingCode('');
      freshLink = !(await hasSavedLogin());
    }
    this.closedByUser = false;
    this.setStatus('connecting', this.status.savedLogin ? 'Reconnecting to WhatsApp…' : 'Starting a secure link…');
    try {
      if (freshLink) {
        // New link attempt: start from clean keys so a failed attempt can't leave stale pairing data.
        await clearAuthState();
        saveBrowser(this.pairingNumber ? CODE_BROWSER : QR_BROWSER);
      }
      const auth = await loadAuthState();
      const version = await waVersion();
      const browser = savedBrowser() || (this.pairingNumber ? CODE_BROWSER : QR_BROWSER);
      const sock = makeWASocket({
        auth: auth.state,
        logger: quietLogger,
        ...(version ? { version } : {}),
        browser,
        markOnlineOnConnect: false,
        syncFullHistory: false,
        generateHighQualityLinkPreview: false,
        getMessage: async () => undefined,
      });
      this.sock = sock;
      sock.ev.on('creds.update', auth.saveCreds);
      sock.ev.on('connection.update', (u) => this.onUpdate(sock, u));
    } catch (err) {
      this.setStatus('error', `Couldn't start WhatsApp: ${err.message}`);
    }
  }

  onUpdate(sock, { connection, lastDisconnect, qr }) {
    if (sock !== this.sock) return;
    if (qr && this.pairingNumber) {
      // WhatsApp is ready to link: ask once per connection for a pairing code instead.
      if (this.pairingSock !== sock) {
        this.pairingSock = sock;
        sock
          .requestPairingCode(this.pairingNumber)
          .then((code) => {
            if (sock !== this.sock) return;
            this.setPairingCode(code);
            this.setStatus('pairing', 'Enter the code in WhatsApp on your phone.');
          })
          .catch((err) => this.setStatus('error', `Couldn't get a link code: ${err.message}`));
      }
    } else if (qr) {
      this.setQr(qr);
      this.setStatus('qr', 'Scan the code with WhatsApp on your phone.');
    }
    if (connection === 'open') {
      this.reconnectAttempts = 0;
      this.setQr('');
      this.setPairingCode('');
      const who = sock.user?.name || sock.user?.id?.split(':')[0] || 'your account';
      this.setStatus('connected', `Linked as ${who}.`, { savedLogin: true });
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      this.sock = null;
      this.setQr('');
      this.setPairingCode('');
      if (this.closedByUser) return;
      if (code === DisconnectReason.loggedOut) {
        clearAuthState();
        saveBrowser(null);
        this.setStatus('disconnected', 'This device was logged out from your phone. Link again to continue.', { savedLogin: false });
        return;
      }
      if (code === DisconnectReason.timedOut && !this.status.savedLogin) {
        this.setStatus('disconnected', this.pairingNumber ? 'The link code expired. Ask for a new one.' : 'The QR code expired. Ask for a new one.');
        return;
      }
      if (code === DisconnectReason.connectionReplaced) {
        this.setStatus('error', 'This login is open in another tab. Use that tab, or reconnect here.');
        return;
      }
      if (this.reconnectAttempts < 5) {
        this.reconnectAttempts++;
        const delay = code === DisconnectReason.restartRequired ? 0 : Math.min(15000, 1000 * 2 ** this.reconnectAttempts);
        this.setStatus('connecting', 'Reconnecting to WhatsApp…');
        setTimeout(() => !this.closedByUser && this.connect(), delay);
        return;
      }
      this.setStatus('error', 'Lost the connection to WhatsApp. Try reconnecting.');
    }
  }

  /** Log this device out of WhatsApp and delete the login from this browser. */
  async logout() {
    this.closedByUser = true;
    const sock = this.sock;
    this.sock = null;
    try {
      if (sock && this.connected) await sock.logout();
      else sock?.end(undefined);
    } catch {
      /* already gone */
    }
    await clearAuthState();
    saveBrowser(null);
    this.setQr('');
    this.setPairingCode('');
    this.setStatus('disconnected', 'Unlinked. Your login was deleted from this browser.', { savedLogin: false });
  }

  async resolveJid(digits) {
    if (!this.sock || !this.connected) throw new Error('Connect WhatsApp first.');
    const [result] = await this.sock.onWhatsApp(digits);
    return result?.exists ? result.jid : null;
  }
}

export const whatsapp = new WhatsAppClient();
