import http from 'node:http';
import cookieParser from 'cookie-parser';
import pino from 'pino';
import { Server } from 'socket.io';
import { AUTH_COOKIE, createApp, SID_COOKIE } from './app.js';
import { installRawCapture } from './capture.js';
import { config } from './config.js';
import { SessionManager, SID_PATTERN } from './sessions.js';
import { StatsStore } from './stats.js';

const logger = pino({ level: config.logLevel });
if (config.captureMessages) installRawCapture();
const waLogger = logger.child({ module: 'baileys' }, { level: process.env.BAILEYS_LOG_LEVEL || 'warn' });

if (config.cookieSecret === 'change-me-in-production' && process.env.NODE_ENV === 'production') {
  logger.fatal('COOKIE_SECRET is not set. Set it to a long random string (e.g. `openssl rand -hex 32`).');
  process.exit(1);
}

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const key = part.slice(0, i).trim();
    try {
      out[key] = decodeURIComponent(part.slice(i + 1).trim());
    } catch {
      /* skip malformed */
    }
  }
  return out;
}

// The request listener must exist before Socket.IO attaches, so Socket.IO can wrap it and
// keep /socket.io traffic away from Express. The app itself needs `io`, hence the indirection.
let app = null;
const server = http.createServer((req, res) => app(req, res));
const io = new Server(server, { serveClient: false, maxHttpBufferSize: 1e5 });
const stats = new StatsStore(config.dataDir);
const sessions = new SessionManager({ io, logger, waLogger });
app = createApp({ sessions, stats, logger });

// Socket.IO: tie each socket to the browser's session via the signed cookie.
io.use((socket, next) => {
  const cookies = cookieParser.signedCookies(parseCookies(socket.handshake.headers.cookie), config.cookieSecret);
  const sid = cookies[SID_COOKIE];
  if (!sid || !SID_PATTERN.test(sid)) return next(new Error('no-session'));
  if (config.studioPassword && cookies[AUTH_COOKIE] !== 'ok') return next(new Error('unauthorized'));
  socket.data.sid = sid;
  next();
});

io.on('connection', (socket) => {
  const session = sessions.get(socket.data.sid);
  socket.join(session.id);
  session.sockets.add(socket.id);
  sessions.touch(session);
  socket.emit('whatsapp:status', sessions.status(session));
  if (session.conn.qr) socket.emit('whatsapp:qr', session.conn.qr);
  // With persisted logins, quietly reconnect a saved login when the page opens.
  if (config.persistLogins && sessions.status(session).savedLogin && session.conn.status.state === 'disconnected') {
    session.conn.connect().catch((err) => logger.warn({ err: err.message }, 'auto-reconnect failed'));
  }
  socket.on('disconnect', () => {
    session.sockets.delete(socket.id);
    sessions.touch(session);
  });
});

server.listen(config.port, config.host, () => {
  logger.info(`Sound sticker server on http://localhost:${config.port} (audio mode: ${config.audioMode}, persist logins: ${config.persistLogins})`);
});

async function shutdown(signal) {
  logger.info(`${signal} received, shutting down`);
  stats.flush();
  await sessions.shutdown();
  io.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
