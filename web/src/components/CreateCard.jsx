import { useEffect, useMemo, useRef, useState } from 'react';
import { loadConverter } from '../media/convert.js';
import { Button, Field, Notice, Progress, SpeakerIcon, UploadIcon } from '../ui.jsx';
import { formatMb, formatSeconds, MAX_SECONDS, MAX_UPLOAD_MB, phoneState, videoState } from '../validation.js';

export default function CreateCard({ studio }) {
  const { status, send } = studio;
  const [progress, setProgress] = useState(null);
  const [file, setFile] = useState(null);
  const [duration, setDuration] = useState(null);
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [muted, setMuted] = useState(true);
  const inputRef = useRef(null);
  const videoRef = useRef(null);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  const connected = status.state === 'connected';
  const video = videoState(file);
  const phoneCheck = phoneState(phone);
  const ready = connected && video.valid && phoneCheck.valid && !sending;

  function pick(f) {
    setNotice(null);
    setDuration(null);
    setMuted(true);
    setFile(f || null);
    // Start fetching the converter in the background as soon as there's a video to convert.
    if (f) loadConverter().catch(() => {});
  }

  async function submit(e) {
    e.preventDefault();
    if (!ready) return;
    setSending(true);
    setNotice(null);
    setProgress({ progress: 1, message: 'Starting…' });
    try {
      const message = await send(file, phone, setProgress);
      setNotice({ type: 'success', text: message });
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      console.error(err);
      setNotice({ type: 'error', text: err.message || 'Something went wrong. Try again.' });
    } finally {
      setSending(false);
      setTimeout(() => setProgress(null), 1500);
    }
  }

  let blocker = null;
  if (!connected) blocker = 'Connect WhatsApp to send.';
  else if (!file) blocker = 'Choose a video to continue.';
  else if (!video.valid) blocker = 'Choose a different video to continue.';
  else if (!phoneCheck.valid) blocker = 'Enter the number to send it to.';

  const fileMeta = file && video.valid
    ? [formatMb(file.size), duration ? formatSeconds(duration) : null].filter(Boolean).join(' · ')
    : null;
  const trimNote = duration && duration > MAX_SECONDS ? `Only the first ${MAX_SECONDS} seconds will be used.` : null;

  return (
    <section className="card create-card glide" aria-labelledby="create-title">
      <div className="card-head">
        <p className="kicker">Steps 2 and 3</p>
        <h2 className="title-3" id="create-title">Make a sound sticker</h2>
        <p className="secondary">Pick a short clip with sound. Your device shapes it into a 512 × 512 animated sticker under 500 KB and keeps the audio in sync.</p>
      </div>

      <form onSubmit={submit} className="create-form">
        <div className="field">
          <span className="field-label" id="video-label">Video</span>
          <label
            className={`drop ${dragging ? 'dragging' : ''} ${file ? 'has-file' : ''} ${video.error ? 'bad' : video.valid ? 'ok' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files?.[0]);
            }}
          >
            <input
              ref={inputRef}
              type="file"
              className="sr-only"
              accept="video/*,.mp4,.mov,.webm"
              aria-labelledby="video-label"
              onChange={(e) => pick(e.target.files?.[0])}
            />
            {previewUrl && video.valid ? (
              <span className="sticker-preview" title="How your sticker will be framed">
                <video
                  ref={videoRef}
                  src={previewUrl}
                  autoPlay
                  loop
                  muted={muted}
                  playsInline
                  onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                />
              </span>
            ) : (
              <span className="drop-icon">
                <UploadIcon />
              </span>
            )}
            <span className="drop-text">
              <b>{file ? file.name : 'Choose a video'}</b>
              <small>{file ? 'Tap to choose a different one' : `or drop it here · MP4, MOV or WebM · up to ${MAX_UPLOAD_MB} MB`}</small>
            </span>
          </label>
          {video.error && <p className="hint bad" role="alert">{video.error}</p>}
          {fileMeta && (
            <div className="file-meta">
              <p className={`hint ${trimNote ? '' : 'ok'}`}>{trimNote ? `${fileMeta}. ${trimNote}` : `${fileMeta}. Looks good.`}</p>
              <button type="button" className="text-button" onClick={() => setMuted((m) => !m)} aria-pressed={!muted}>
                <SpeakerIcon muted={muted} />
                {muted ? 'Hear it' : 'Mute'}
              </button>
            </div>
          )}
        </div>

        <Field
          label="Send to"
          value={phone}
          onChange={setPhone}
          leading="+"
          valid={phoneCheck.valid}
          error={phoneCheck.error}
          hint="Country code, then the number. For example 91 98765 43210."
          validHint={phoneCheck.valid ? `Sends to +${phoneCheck.digits}. Use your own number to get it in “Message yourself”.` : null}
          inputProps={{ inputMode: 'tel', autoComplete: 'tel', placeholder: 'Country code and number' }}
        />

        <Progress progress={progress} />
        <Notice notice={notice} onClose={() => setNotice(null)} />

        <div className="button-stack">
          <Button type="submit" variant="blue" className="btn-full" disabled={!ready} busy={sending}>
            {sending ? 'Making your sticker…' : 'Send sound sticker'}
          </Button>
          {blocker && !sending && <p className="footnote centered">{blocker}</p>}
        </div>
      </form>
    </section>
  );
}
