# WhatsApp audio sticker

Turn a short video into an animated WhatsApp sticker with its sound attached, and send it to any chat from your own account.

It works like WhatsApp Web: you scan a QR code once, the server joins your account as a linked device ([Baileys](https://github.com/WhiskeySockets/Baileys)), converts your clip with ffmpeg and sends the sticker plus its audio.

> **Unofficial.** WhatsApp's terms don't allow unofficial clients, and accounts that use them can be limited or banned. Test with a secondary number.

```
Browser (React + Vite)
   │  /api/*  +  /socket.io   (same origin)
   ▼
Node server (Express, Socket.IO, multer, ffmpeg, Baileys)
   │  one linked-device connection per browser cookie, in memory, 30 min idle timeout
   ▼
WhatsApp
```

## Quick start (local)

Requires Node 20+.

```bash
npm run setup          # installs server/ and web/ (ffmpeg comes from ffmpeg-static)
npm test               # 18 tests: media pipeline, API, parsing
npm run dev:server     # http://localhost:3001
npm run dev:web        # http://localhost:5173  (proxies /api and /socket.io to :3001)
```

Or build once and let the server host everything: `npm run build && npm start`, then open http://localhost:3001.

## How it works

| Step | What happens |
|---|---|
| Upload | `POST /api/send` (multipart: `video`, `phone`), up to 100 MB |
| Video | trimmed to 25 s, scaled to fit 512 × 512 with transparent padding, encoded as animated WebP. Tries 15, 12, 10, 8 and 6 fps (lowering quality each step) until it is under 500 KB |
| Audio | extracted as mono Opus/OGG at 48 kHz, cut to the same length, with a 64-bar voice-note waveform |
| Send | sticker uploaded and sent (`isAnimated: true`), then the audio is attached (see audio modes below) |
| Cleanup | uploaded and converted files are deleted after every attempt; phone numbers are never stored |

Live progress, the QR code and the connection status reach the browser over Socket.IO (`job:progress`, `whatsapp:qr`, `whatsapp:status`).

### API

| Route | Purpose |
|---|---|
| `GET /api/session` | `{ authRequired, authenticated }` |
| `POST /api/login` / `POST /api/logout` | optional studio password |
| `GET /api/status` | WhatsApp connection state for this browser |
| `POST /api/link` / `POST /api/unlink` | start linking (QR) / log out and delete the login |
| `POST /api/send` | convert and send; returns `{ message, sendId }` |
| `POST /api/feedback` | `{ sendId, result: sound \| no-sound \| not-received, device }` |
| `POST /api/visit`, `GET /api/stats`, `GET /api/health` | counters and health |

Every POST must carry `X-Local-Client: sound-sticker-web` (a simple CSRF guard).

## Audio attach modes

Newer WhatsApp clients define two fields that Baileys' bundled protocol doesn't have yet (source: [whatsmeow's `WAWebProtobufsE2E.proto`](https://github.com/tulir/whatsmeow/blob/main/proto/waE2E/WAWebProtobufsE2E.proto)):

```
message StickerMessage { oneof audio { AudioMessage audioMessage = 26; } ... }
message Message        { optional FutureProofMessage audioStickerMessage = 134; ... }
```

`server/src/whatsapp/proto-ext.js` teaches Baileys' encoder both fields. Choose the mode with `AUDIO_MODE`:

| Mode | What is sent | Notes |
|---|---|---|
| `embedded` (default) | one `stickerMessage` with the Opus audio inside (field 26) | Apps without sticker sound still show the animated sticker |
| `audio-sticker` | the same sticker wrapped in `audioStickerMessage` (field 134) | Try this if `embedded` stays silent on an up-to-date Android phone |
| `associated` | sticker, then an `AudioMessage` linked by `MessageAssociation` | Earlier guess; Android ignores it |
| `voice-note` | sticker, then a normal voice note | Always plays, but as a separate bubble |
| `sticker-only` | the sticker alone | |

### Capturing a real sound sticker

If you have a sound sticker that plays, you can record its exact structure. `npm run cli:capture` (inside `server/`) links a test account and saves every incoming sticker, audio or associated message to `server/data/captures/`. It saves Baileys' decoded JSON **and** a schema-less dump of the raw protobuf bytes, so fields Baileys doesn't know about yet still show up.

Linked devices get a copy of everything you send, so you need only one account:

1. In `server/`, run `npm run cli:capture` and scan the QR. Or run the server with `CAPTURE_MESSAGES=true`.
2. Forward the working sound sticker to your own "Message yourself" chat.
3. Read the printed tree (saved under `server/data/captures/`) and compare it with what `send.js` builds.

Other CLI tools: `npm run cli:link` (link from the terminal, `--logout` to unlink) and `npm run cli:convert -- clip.mp4 out/` (pipeline only, no WhatsApp).

## Configuration

Copy `.env.example` to `.env` (repo root or `server/`). Main settings:

| Variable | Default | |
|---|---|---|
| `COOKIE_SECRET` | none | **required** in production |
| `STUDIO_PASSWORD` | empty | set it to put the studio behind a password |
| `AUDIO_MODE` / `AUDIO_PTT` | `embedded` / `true` | see above |
| `CAPTURE_MESSAGES` | `false` | save the wire format of stickers/audio you send to `DATA_DIR/captures` |
| `PERSIST_LOGINS` | `false` | `true` saves logins to `DATA_DIR/sessions` so "Reconnect" survives restarts |
| `SESSION_IDLE_MINUTES` | `30` | idle sessions are logged out (memory mode) or closed (persist mode) |
| `MAX_UPLOAD_MB`, `MAX_SECONDS`, `MAX_STICKER_KB` | `100`, `25`, `500` | media limits |
| `MAX_CONCURRENT_JOBS` | `2` | parallel ffmpeg jobs; the rest queue |
| `SENDS_PER_WINDOW`, `SEND_WINDOW_MINUTES` | `10`, `10` | per-browser rate limit |
| `FFMPEG_PATH`, `FFPROBE_PATH` | ffmpeg-static | use a system ffmpeg instead |

## Deploy

Run it on one always-on server (a VPS or EC2 box): the WhatsApp connections are long-lived WebSockets, which serverless hosts can't keep open.

```bash
cp .env.example .env      # set DOMAIN and COOKIE_SECRET (openssl rand -hex 32)
docker compose up -d --build
```

That starts the app (Debian ffmpeg, Node 22, data in a volume) behind Caddy, which handles HTTPS automatically.

**Split hosting (frontend on Vercel or Netlify):** build `web/` and add rewrites from `/api/:path*` and `/socket.io/:path*` to the server. Socket.IO stays on long-polling through those proxies, which works fine. Then set `SECURE_COOKIES=true` and `TRUST_PROXY=1` on the server.

## Project layout

```
server/
  src/index.js            HTTP + Socket.IO bootstrap
  src/app.js              REST routes, upload handling, send job
  src/sessions.js         per-browser WhatsApp sessions, idle sweep
  src/media.js            ffmpeg pipeline (WebP ladder, Opus, waveform)
  src/whatsapp/           Baileys connection, auth state, send strategies
  src/protobuf-dump.js    schema-less protobuf decoder for captures
  scripts/                link / send / capture / convert CLIs
  test/                   node:test suites
web/
  src/components/         Studio, Connect and Create cards, feedback sheet, login
  src/ui.jsx, styles.css  buttons, fields and tokens from the design rules
```
