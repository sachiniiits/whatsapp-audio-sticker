import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { makeFileAuthState, makeMemoryAuthState } from './whatsapp/auth-state.js';
import { WhatsAppConnection } from './whatsapp/connection.js';

export const SID_PATTERN = /^[a-f0-9]{32}$/;

/**
 * One WhatsApp connection per browser (identified by a random cookie id).
 * Other visitors can never reach a session that isn't theirs.
 */
export class SessionManager {
  constructor({ io, logger, waLogger }) {
    this.io = io;
    this.logger = logger;
    this.waLogger = waLogger;
    this.sessions = new Map();
    this.sweeper = setInterval(() => this.sweep(), 60_000);
    this.sweeper.unref();
  }

  authFolder(sid) {
    return path.join(config.dataDir, 'sessions', sid);
  }

  hasPersistedLogin(sid) {
    return config.persistLogins && fs.existsSync(path.join(this.authFolder(sid), 'creds.json'));
  }

  get(sid) {
    if (!SID_PATTERN.test(sid)) throw new Error('invalid session id');
    let session = this.sessions.get(sid);
    if (session) return session;

    const createAuth = config.persistLogins ? () => makeFileAuthState(this.authFolder(sid)) : async () => makeMemoryAuthState();
    const conn = new WhatsAppConnection({ createAuth, logger: this.waLogger });
    session = { id: sid, conn, sockets: new Set(), lastActivity: Date.now(), busy: false };
    conn.on('status', () => this.io.to(sid).emit('whatsapp:status', this.status(session)));
    conn.on('qr', (qr) => this.io.to(sid).emit('whatsapp:qr', qr));
    this.sessions.set(sid, session);
    return session;
  }

  status(session) {
    const { conn } = session;
    return { ...conn.status, savedLogin: conn.hasSavedLogin || this.hasPersistedLogin(session.id) };
  }

  touch(session) {
    session.lastActivity = Date.now();
  }

  emitProgress(sid, progress) {
    this.io.to(sid).emit('job:progress', progress);
  }

  /** Drop sessions with no open page and no activity for SESSION_IDLE_MINUTES. */
  async sweep(now = Date.now()) {
    const idleMs = config.sessionIdleMinutes * 60_000;
    for (const session of this.sessions.values()) {
      if (session.busy || session.sockets.size > 0 || now - session.lastActivity < idleMs) continue;
      await this.discard(session);
    }
  }

  async discard(session) {
    this.sessions.delete(session.id);
    try {
      // Memory logins can never be reused, so log the device out to clean up the phone's
      // "Linked devices" list. Persisted logins are kept for "Reconnect my WhatsApp".
      if (config.persistLogins) await session.conn.close();
      else await session.conn.logout();
    } catch (err) {
      this.logger.warn({ err: err.message }, 'error discarding session');
    }
    this.logger.info({ sid: session.id.slice(0, 6) }, 'session discarded');
  }

  async shutdown() {
    clearInterval(this.sweeper);
    await Promise.all([...this.sessions.values()].map((s) => s.conn.close().catch(() => {})));
  }
}
