import { EventEmitter } from 'node:events';
import makeWASocket, { Browsers, DisconnectReason, fetchLatestBaileysVersion } from 'baileys';

let cachedVersion = null;
async function waVersion(logger) {
  if (cachedVersion) return cachedVersion;
  try {
    const { version } = await fetchLatestBaileysVersion();
    cachedVersion = version;
  } catch (err) {
    logger?.warn({ err: err.message }, 'could not fetch latest WA version, using Baileys default');
    cachedVersion = undefined;
  }
  return cachedVersion;
}

/**
 * One linked-device WhatsApp connection with a small state machine:
 *   disconnected -> connecting -> qr -> connected
 *                         \-> error
 * Emits 'status' ({ state, message }), 'qr' (string) and 'message' (raw Baileys upsert).
 */
export class WhatsAppConnection extends EventEmitter {
  constructor({ createAuth, logger, browserName = 'Sound Sticker' }) {
    super();
    this.createAuth = createAuth; // async () => { state, saveCreds, clear }
    this.auth = null;
    this.needsFreshAuth = true;
    this.logger = logger;
    this.browserName = browserName;
    this.sock = null;
    this.status = { state: 'disconnected', message: 'WhatsApp is not linked.' };
    this.qr = '';
    this.closedByUser = false;
    this.reconnectAttempts = 0;
  }

  get connected() {
    return this.status.state === 'connected';
  }

  get hasSavedLogin() {
    return Boolean(this.auth?.state.creds?.registered);
  }

  setStatus(state, message) {
    this.status = { state, message };
    this.emit('status', this.status);
  }

  async ensureAuth() {
    if (!this.auth || this.needsFreshAuth) {
      this.auth = await this.createAuth();
      this.needsFreshAuth = false;
    }
    return this.auth;
  }

  async connect() {
    if (this.sock && ['connecting', 'qr', 'connected'].includes(this.status.state)) return this.status;
    this.closedByUser = false;
    await this.ensureAuth();
    this.setStatus('connecting', this.hasSavedLogin ? 'Reconnecting to WhatsApp…' : 'Starting a secure link…');
    const version = await waVersion(this.logger);
    const sock = makeWASocket({
      auth: this.auth.state,
      logger: this.logger,
      version,
      browser: Browsers.appropriate(this.browserName),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
      generateHighQualityLinkPreview: false,
      getMessage: async () => undefined,
    });
    this.sock = sock;

    sock.ev.on('creds.update', () => this.auth.saveCreds());
    sock.ev.on('messages.upsert', (upsert) => this.emit('message', upsert));
    sock.ev.on('connection.update', (update) => this.onConnectionUpdate(sock, update));
    return this.status;
  }

  onConnectionUpdate(sock, { connection, lastDisconnect, qr }) {
    if (sock !== this.sock) return; // stale socket
    if (qr) {
      this.qr = qr;
      this.setStatus('qr', 'Scan the code in WhatsApp → Linked devices → Link a device.');
      this.emit('qr', qr);
    }
    if (connection === 'open') {
      this.qr = '';
      this.reconnectAttempts = 0;
      const who = sock.user?.name || sock.user?.id?.split(':')[0] || 'your account';
      this.setStatus('connected', `Linked as ${who}.`);
      this.emit('qr', '');
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      this.sock = null;
      this.qr = '';
      this.emit('qr', '');
      if (this.closedByUser) {
        this.setStatus('disconnected', 'WhatsApp is not linked.');
        return;
      }
      if (code === DisconnectReason.loggedOut) {
        this.auth.clear().catch(() => {});
        this.needsFreshAuth = true;
        this.setStatus('disconnected', 'This device was logged out from your phone. Link again to continue.');
        return;
      }
      if (code === DisconnectReason.timedOut && !this.hasSavedLogin) {
        this.setStatus('disconnected', 'The QR code expired. Ask for a new one.');
        return;
      }
      if (code === DisconnectReason.connectionReplaced) {
        this.setStatus('error', 'This login was opened somewhere else. Link again here to take it back.');
        return;
      }
      // restartRequired (515) right after scanning, or a transient network drop.
      if (this.reconnectAttempts < 5) {
        this.reconnectAttempts++;
        const delay = code === DisconnectReason.restartRequired ? 0 : Math.min(15_000, 1000 * 2 ** this.reconnectAttempts);
        this.setStatus('connecting', 'Reconnecting to WhatsApp…');
        setTimeout(() => {
          if (!this.closedByUser) this.connect().catch((err) => this.setStatus('error', err.message));
        }, delay);
        return;
      }
      this.setStatus('error', 'Lost the connection to WhatsApp. Try linking again.');
    }
  }

  /** Close the socket but keep the login (so it can reconnect later). */
  async close() {
    this.closedByUser = true;
    const sock = this.sock;
    this.sock = null;
    try {
      sock?.end(undefined);
    } catch {
      /* ignore */
    }
    this.setStatus('disconnected', this.hasSavedLogin ? 'Disconnected. Reconnect any time.' : 'WhatsApp is not linked.');
  }

  /** Log the linked device out of WhatsApp and delete the saved login. */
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
    await this.auth?.clear().catch(() => {});
    this.needsFreshAuth = true;
    this.setStatus('disconnected', 'Unlinked. Your login was deleted.');
  }

  /** Check a number is on WhatsApp and return its JID. */
  async resolveJid(digits) {
    if (!this.sock || !this.connected) throw new Error('WhatsApp is not linked.');
    const [result] = await this.sock.onWhatsApp(digits);
    if (!result?.exists) return null;
    return result.jid;
  }
}
