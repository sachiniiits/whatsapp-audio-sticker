import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import multer from 'multer';
import { config } from './config.js';
import { Limiter, RateLimiter } from './limiter.js';
import { convertToSoundSticker, MediaError } from './media.js';
import { normalizePhone } from './phone.js';
import { SID_PATTERN } from './sessions.js';
import { FEEDBACK_DEVICES, FEEDBACK_RESULTS } from './stats.js';
import { sendSoundSticker } from './whatsapp/send.js';

export const SID_COOKIE = 'ss_sid';
export const AUTH_COOKIE = 'ss_auth';
export const CLIENT_HEADER = 'x-local-client';
const ONE_YEAR = 365 * 24 * 3600 * 1000;

const cookieOptions = (maxAge) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: config.secureCookies,
  signed: true,
  maxAge,
  path: '/',
});

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function passwordMatches(input) {
  const a = crypto.createHash('sha256').update(String(input ?? '')).digest();
  const b = crypto.createHash('sha256').update(config.studioPassword).digest();
  return crypto.timingSafeEqual(a, b);
}

export const isAuthenticated = (signedCookies) => !config.studioPassword || signedCookies?.[AUTH_COOKIE] === 'ok';

export function createApp({ sessions, stats, logger }) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? true : process.env.TRUST_PROXY);
  app.use(cookieParser(config.cookieSecret));
  app.use(express.json({ limit: '32kb' }));

  fs.mkdirSync(config.tmpDir, { recursive: true });
  const upload = multer({
    dest: path.join(config.tmpDir, 'uploads'),
    limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1, fields: 5 },
    fileFilter: (req, file, cb) => {
      const ok = /^video\//.test(file.mimetype) || /\.(mp4|mov|webm|mkv|m4v|3gp|gif)$/i.test(file.originalname);
      cb(ok ? null : new HttpError(415, 'Please choose a video file (MP4, MOV or WebM).'), ok);
    },
  });
  const jobs = new Limiter(config.maxConcurrentJobs);
  const sendLimit = new RateLimiter(config.sendsPerWindow, config.sendWindowMinutes * 60_000);

  // Every visitor gets a random, signed session id cookie.
  app.use('/api', (req, res, next) => {
    let sid = req.signedCookies[SID_COOKIE];
    if (!sid || !SID_PATTERN.test(sid)) {
      sid = crypto.randomBytes(16).toString('hex');
      res.cookie(SID_COOKIE, sid, cookieOptions(ONE_YEAR));
    }
    req.sid = sid;
    next();
  });

  // Simple CSRF guard: browsers won't add a custom header to a cross-site form post.
  app.use('/api', (req, res, next) => {
    if (req.method === 'POST' && req.get(CLIENT_HEADER) !== 'sound-sticker-web') {
      return next(new HttpError(403, 'Missing client header.'));
    }
    next();
  });

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, sessions: sessions.sessions.size, queued: jobs.waiting });
  });

  app.get('/api/session', (req, res) => {
    res.json({ authRequired: Boolean(config.studioPassword), authenticated: isAuthenticated(req.signedCookies) });
  });

  app.post('/api/login', (req, res) => {
    if (!config.studioPassword) return res.json({ ok: true });
    if (!passwordMatches(req.body?.password)) throw new HttpError(401, 'Wrong password.');
    res.cookie(AUTH_COOKIE, 'ok', cookieOptions(30 * 24 * 3600 * 1000));
    res.json({ ok: true });
  });

  app.post('/api/logout', (req, res) => {
    res.clearCookie(AUTH_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  // Everything below needs the studio password (when one is set).
  app.use('/api', (req, res, next) => {
    if (!isAuthenticated(req.signedCookies)) return next(new HttpError(401, 'Please sign in.'));
    req.session = sessions.get(req.sid);
    sessions.touch(req.session);
    next();
  });

  app.get('/api/status', (req, res) => {
    res.json(sessions.status(req.session));
  });

  app.post('/api/visit', (req, res) => {
    res.json({ visits: stats.addVisit() });
  });

  app.get('/api/stats', (req, res) => {
    res.json(stats.summary());
  });

  app.post('/api/link', async (req, res) => {
    const { conn } = req.session;
    try {
      await conn.connect();
    } catch (err) {
      logger.error({ err }, 'link failed');
      conn.setStatus('error', 'Could not start the WhatsApp connection. Try again in a moment.');
    }
    res.json(sessions.status(req.session));
  });

  app.post('/api/unlink', async (req, res) => {
    await req.session.conn.logout();
    res.json(sessions.status(req.session));
  });

  app.post('/api/send', upload.single('video'), async (req, res) => {
    const session = req.session;
    const file = req.file;
    const started = Date.now();
    const sendId = crypto.randomUUID();
    const workDir = path.join(config.tmpDir, 'jobs', sendId);
    let lastMessage = 'Working…';
    const progress = (stage, pct, message) => {
      if (message) lastMessage = message;
      sessions.emitProgress(session.id, { stage, progress: Math.max(0, Math.min(100, Math.round(pct))), message: lastMessage });
    };
    let media = null;
    let claimed = false;

    try {
      if (!file) throw new HttpError(400, 'Choose a video first.');
      const digits = normalizePhone(req.body?.phone);
      if (!digits) throw new HttpError(400, 'Enter the number with its country code, e.g. 91 98765 43210.');
      if (!session.conn.connected) throw new HttpError(409, 'Link your WhatsApp first.');
      if (session.busy) throw new HttpError(429, 'Still making your last sticker. Give it a moment.');
      const wait = sendLimit.take(session.id);
      if (wait) throw new HttpError(429, `You're sending a lot. Try again in ${Math.ceil(wait / 60_000)} min.`);

      session.busy = true;
      claimed = true;
      progress('upload', 5, 'Video received.');
      const result = await jobs.run(
        async () => {
          media = await convertToSoundSticker(file.path, workDir, {
            onProgress: (stage, pct, message) => progress(stage, 5 + pct * 0.65, message),
          });
          progress('lookup', 72, 'Finding that number on WhatsApp…');
          const jid = await session.conn.resolveJid(digits);
          if (!jid) throw new HttpError(404, `${digits} doesn't seem to be on WhatsApp. Check the country code.`);
          const steps = { upload: 78, send: 88, audio: 94 };
          return sendSoundSticker(session.conn.sock, jid, {
            webpPath: media.webpPath,
            audioPath: media.audioPath,
            seconds: media.seconds,
            mode: config.audioMode,
            associationType: config.audioAssociationType,
            ptt: config.audioPtt,
            logger,
            onProgress: (stage, message) => progress(stage, steps[stage] ?? 90, message),
          });
        },
        (position) => progress('queue', 5, `Waiting in line (${position} ahead)…`),
      );

      progress('done', 100, 'Sent!');
      stats.recordSend({
        sendId,
        ok: true,
        ms: Date.now() - started,
        seconds: media.seconds,
        sourceSeconds: media.sourceSeconds,
        hasAudio: media.hasAudio,
        fps: media.fps,
        stickerBytes: media.stickerBytes,
        mode: result.mode,
      });
      const notes = [];
      if (media.trimmed) notes.push(`trimmed to ${config.maxSeconds} s`);
      if (!media.hasAudio) notes.push('the video had no sound, so it went as a silent sticker');
      res.json({
        message: `Sticker sent! Open the chat on your phone and tap it to play the sound.${notes.length ? ` (${notes.join('; ')})` : ''}`,
        sendId,
      });
    } catch (err) {
      const status = err.status || (err instanceof MediaError ? 422 : 500);
      if (!(err instanceof HttpError) || status >= 500) logger.warn({ err: err.message }, 'send failed');
      const message = status >= 500 ? 'Something went wrong while sending. Try again.' : err.message;
      if (claimed) {
        stats.recordSend({ sendId, ok: false, ms: Date.now() - started, seconds: media?.seconds, error: err.message.slice(0, 300) });
      }
      if (claimed) sessions.emitProgress(session.id, null);
      res.status(status).json({ error: message });
    } finally {
      if (claimed) session.busy = false;
      sessions.touch(session);
      if (file) fsp.rm(file.path, { force: true }).catch(() => {});
      fsp.rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  });

  app.post('/api/feedback', (req, res) => {
    const { sendId, result, device } = req.body || {};
    if (typeof sendId !== 'string' || !FEEDBACK_RESULTS.includes(result)) throw new HttpError(400, 'Invalid feedback.');
    stats.recordFeedback(sendId, result, FEEDBACK_DEVICES.includes(device) ? device : 'unknown');
    res.json({ ok: true });
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  // Serve the built frontend when it's next to us (single-process deploy).
  if (fs.existsSync(path.join(config.webDist, 'index.html'))) {
    app.use(express.static(config.webDist, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/socket.io')) return next();
      res.sendFile(path.join(config.webDist, 'index.html'));
    });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    let status = err.status || 500;
    let message = err.message;
    if (err instanceof multer.MulterError) {
      status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      message = err.code === 'LIMIT_FILE_SIZE' ? `That video is over ${config.maxUploadMb} MB.` : 'Upload failed.';
    }
    if (status >= 500) {
      logger.error({ err }, 'request failed');
      message = 'Something went wrong.';
    }
    if (req.file) fsp.rm(req.file.path, { force: true }).catch(() => {});
    res.status(status).json({ error: message });
  });

  return app;
}
