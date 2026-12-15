# WhatsApp Audio Stickers

[![WhatsApp Audio Stickers: create stickers with sound](web/public/og-image.jpg)](https://audiosticker.vercel.app/)

**Make WhatsApp stickers with sound, right in your browser.**

**Try it:** https://audiosticker.vercel.app/

Turn a short video into an animated WhatsApp sticker with its sound attached, and send it to any chat from your own account.

**Everything runs on your device, in the browser tab.** There is no server: the page is static files, the video is converted with ffmpeg compiled to WebAssembly, and the tab itself joins your WhatsApp account as a linked device ([Baileys](https://github.com/WhiskeySockets/Baileys), bundled for the browser) and sends the sticker straight to WhatsApp.

> **Unofficial.** WhatsApp's terms don't allow unofficial clients, and accounts that use them can be limited or banned. Test with a secondary number.

```
Your browser tab
 ├─ React UI
 ├─ ffmpeg.wasm      video → 512×512 animated WebP (< 500 KB) + Opus audio
 ├─ Baileys          linked-device WhatsApp client, login saved in IndexedDB
 └─ WebCrypto        media encryption
        │  wss://web.whatsapp.com  (Noise-encrypted)
        │  https://mmg.whatsapp.net (encrypted media upload)
        ▼
     WhatsApp
```

## Quick start

Requires Node 20+ to build.

```bash
npm run setup     # installs web/
npm run dev       # http://localhost:5173
npm run build     # static site in web/dist
npm run preview   # serve the build locally
```

## How it works

| Step | Where | What happens |
|---|---|---|
| Link | browser ↔ WhatsApp | Baileys opens WhatsApp's WebSocket from the page. Link with a QR code (first and default on desktop) or with your phone number and an 8-character code (first and default in the phone layout, where you can't scan your own screen; WhatsApp: Linked devices, Link with phone number instead). The login is stored in this browser's IndexedDB and restored on the next visit |
| Edit | your device | A WhatsApp-style editor: trim the clip on a filmstrip (up to 25 s), frame the square sticker (Fill: drag to position, pinch, scroll or slider to zoom; Fit: whole frame with see-through edges), and choose the sound: the video's own, a window of an uploaded audio file (slide it along the waveform), or none. One preview button plays the result with its sound |
| Convert | your device | ffmpeg.wasm (about 32 MB, downloaded once and cached) cuts the chosen part, crops the chosen square (or fits the frame), shrinks once to a 512 px 15 fps intermediate, then encodes animated WebP, trying 15, 12, 10, 8 and 6 fps until it is under 500 KB. The chosen sound (video part or audio-file window) becomes mono Opus/OGG with a 64-bar waveform |
| Encrypt + upload | browser → WhatsApp | WebCrypto encrypts the sticker and audio (AES-256-CBC + HMAC, WhatsApp's media scheme) and uploads them to WhatsApp's media hosts, which allow cross-origin uploads |
| Send | browser → WhatsApp | one `stickerMessage` carrying the audio in field 26 (see below) |

After a successful send, a small note may ask for a GitHub star or offer to share the site. It shows at most once per visit, never again after Star, and after Not now only once 3 weeks and 3 more sends have passed (`web/src/engagement.js`). Its choices are kept in the browser's local storage.

Visits are counted anonymously with [Vercel Web Analytics](https://vercel.com/docs/analytics), which uses no cookies. A few events are tracked without personal data (sticker sent with sound and framing type, link method, star and share clicks); custom events are only recorded on Vercel's Pro plan.

Nothing is sent anywhere except WhatsApp, and no one but you holds the login. Unlink on the page to log the device out and delete the stored login.

### Browser build notes

Baileys targets Node, so `web/vite.config.js` swaps in browser equivalents:
- `crypto`, `buffer`, `events`, `zlib` and similar come from `vite-plugin-node-polyfills`.
- `ws` becomes `src/shims/ws.js`, a wrapper around the browser WebSocket.
- `async_hooks` becomes `src/shims/async-hooks.js`.
- `fs`, `child_process` and the optional image and preview libraries are stubbed. The app never needs them: media encryption and upload live in `src/wa/media.js`.
- `src/shims/node-runtime.js` adds Node's timer `unref()`.

Baileys (about 1.5 MB gzipped) loads after the page paints. The converter loads when you pick a video.

## Audio attach modes

Newer WhatsApp clients define two fields that Baileys' bundled protocol doesn't have yet (source: [whatsmeow's `WAWebProtobufsE2E.proto`](https://github.com/tulir/whatsmeow/blob/main/proto/waE2E/WAWebProtobufsE2E.proto)):

```
message StickerMessage { oneof audio { AudioMessage audioMessage = 26; } ... }
message Message        { optional FutureProofMessage audioStickerMessage = 134; ... }
```

`web/src/wa/proto-ext.js` teaches Baileys' encoder both fields.

| Mode | What is sent |
|---|---|
| `embedded` (default, tested working on Android) | one `stickerMessage` with the Opus audio inside (field 26) |
| `audio-sticker` | the same sticker wrapped in `audioStickerMessage` (field 134) |
| `voice-note` | the sticker, then a normal voice note |

To try another mode, run `localStorage.setItem('ss-audio-mode', 'audio-sticker')` in the browser console. Sticker sound plays when you tap the sticker in up-to-date WhatsApp for Android. iPhone, Web and Desktop currently show the animation only.

### Diagnostics page

Open the site with `?diagnostics` (for example `https://audiosticker.vercel.app/?diagnostics`) to see how a sticker sent from your phone is built. Link the page as usual, then send a sticker to your own chat from WhatsApp on your phone: the page reads the raw message (including fields Baileys doesn't know), downloads and inspects the sticker and sound files (WebP frames and length; audio container, codec, channels and length), and shows a report to copy into a GitHub issue. Reports keep only field numbers, sizes, mimetypes and plain numbers; phone numbers, links, keys and message text are removed. It is how to compare a sound sticker made by WhatsApp itself with ours on devices we can't test on. Code: `web/src/diag/`. In development, `?diagnostics&demo` adds two sample reports.

## Deploy

It is a static site, so any static host works. On Vercel:
- **Root Directory:** `web`
- **Framework:** Vite
- **Build command:** `npm run build`
- **Output directory:** `dist`

No environment variables or special headers are needed: single-threaded ffmpeg.wasm doesn't require cross-origin isolation.

- **Link previews:** the build writes Open Graph and Twitter tags pointing at `og-image.jpg` with an absolute URL taken from Vercel's `VERCEL_PROJECT_PRODUCTION_URL`. Set `SITE_URL` (e.g. `https://stickers.example.com`) to use a custom domain instead.
- **Analytics:** enable Web Analytics in the Vercel project (Analytics tab). The tracking code is already in the app.

## Developer tools (optional)

`tools/` holds Node command-line helpers used during development. The app doesn't need them.

```bash
npm run setup:tools
cd tools
npm run link                         # link a test account from the terminal (QR in the terminal)
npm run send -- clip.mp4 <number>    # convert with native ffmpeg and send
npm run capture                      # record the wire format of stickers/audio you send, incl. unknown fields
npm run convert -- clip.mp4 out/     # conversion only
npm test                             # 22 tests: pipeline, protobuf extension, parsing, diagnostics
```

`capture` is how to study a sticker made by another app: link it, forward the sticker to "Message yourself", and read the raw protobuf tree saved under `tools/data/captures/`.

## Project layout

```
web/
  src/components/      Studio, Connect and Create cards
  src/wa/              browser WhatsApp client, IndexedDB auth, media crypto/upload, send modes
  src/media/           ffmpeg.wasm conversion pipeline
  src/diag/            diagnostics page logic: raw protobuf reader, media decrypt and probes, capture
  src/shims/           browser stand-ins for Node modules Baileys expects
  scripts/             generator for the messaging doodle background
tools/                 optional Node CLIs (link, send, capture, convert) and tests
```
