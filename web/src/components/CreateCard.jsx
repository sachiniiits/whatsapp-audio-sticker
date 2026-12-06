import { useEffect, useMemo, useRef, useState } from 'react';
import { detectCountry, rememberCountry, resolvePhone } from '../countries.js';
import { loadConverter } from '../media/convert.js';
import { engagement } from '../engagement.js';
import { AutoHeight, Button, Notice, Progress, UploadIcon } from '../ui.jsx';
import AfterSendNote from './AfterSendNote.jsx';
import { formatMb, formatSeconds, MAX_UPLOAD_MB, videoState } from '../validation.js';
import { cropRect } from './editor/CropStage.jsx';
import StickerEditor, { initialEdit } from './editor/StickerEditor.jsx';
import PhoneField from './PhoneField.jsx';

export default function CreateCard({ studio }) {
  const { status, send } = studio;
  const [progress, setProgress] = useState(null);
  const [file, setFile] = useState(null);
  const [edit, setEdit] = useState(initialEdit);
  const [meta, setMeta] = useState({ duration: 0, width: 0, height: 0 });
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [askStar, setAskStar] = useState(false);
  const inputRef = useRef(null);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  const connected = status.state === 'connected';
  const video = videoState(file);
  const [country, setCountry] = useState(detectCountry);
  const phoneCheck = resolvePhone(country, phone);
  const audioReady = edit.audio.kind !== 'file' || (edit.audio.file && edit.audio.duration > 0);
  const editReady = meta.duration > 0 && edit.end > edit.start && audioReady;
  const ready = connected && video.valid && editReady && phoneCheck.valid && !sending;

  function pick(f) {
    setNotice(null);
    setMeta({ duration: 0, width: 0, height: 0 });
    setEdit(initialEdit());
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
      const options = {
        start: edit.start,
        end: edit.end,
        crop: edit.mode === 'fill' && meta.width ? cropRect(meta, edit.crop) : null,
        audio: { kind: edit.audio.kind, file: edit.audio.file, start: edit.audio.start },
      };
      const message = await send(file, phoneCheck.digits, options, setProgress);
      setNotice({ type: 'success', text: message });
      // A moment after the success message, maybe ask for a star (rules in engagement.js).
      if (engagement.afterSend()) setTimeout(() => setAskStar(true), 700);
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
  else if (!audioReady) blocker = 'Choose an audio file, or pick another sound option.';
  else if (!phoneCheck.valid) blocker = 'Enter the number to send it to.';

  const hasVideo = Boolean(file && video.valid);

  return (
    <section className="card create-card glide" aria-labelledby="create-title">
      <AutoHeight className="card-stack">
      <div className="card-head">
        <p className="kicker">Steps 2 and 3</p>
        <h2 className="title-3" id="create-title">Make a sound sticker</h2>
        <p className="secondary">Pick a video, choose the moment and the framing, and pick the sound. Your device makes a 512 × 512 animated sticker under 500 KB.</p>
      </div>

      <form onSubmit={submit} className="create-form">
        <div className="field">
          <span className="field-label" id="video-label">Video</span>
          <label
            className={`drop ${hasVideo ? 'compact' : ''} ${dragging ? 'dragging' : ''} ${video.error ? 'bad' : ''}`}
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
            <span className="drop-icon">
              <UploadIcon />
            </span>
            <span className="drop-text">
              <b>{file ? file.name : 'Choose a video'}</b>
              <small>
                {hasVideo
                  ? `${[formatMb(file.size), meta.duration ? formatSeconds(meta.duration) : null].filter(Boolean).join(' · ')} · Tap to change`
                  : `or drop it here · MP4, MOV or WebM · up to ${MAX_UPLOAD_MB} MB`}
              </small>
            </span>
          </label>
          {video.error && <p className="hint bad" role="alert">{video.error}</p>}
        </div>

        {hasVideo && <StickerEditor key={previewUrl} url={previewUrl} edit={edit} onEditChange={setEdit} meta={meta} onMetaChange={setMeta} />}

        <PhoneField
          country={country}
          onCountryChange={(c) => {
            setCountry(c);
            rememberCountry(c);
          }}
          value={phone}
          onChange={setPhone}
          check={phoneCheck}
        />

        <Progress progress={progress} />
        <Notice notice={notice} onClose={() => setNotice(null)} />
        {askStar && <AfterSendNote onClose={() => setAskStar(false)} />}

        <div className="button-stack">
          <Button type="submit" variant="blue" className="btn-full" disabled={!ready} busy={sending}>
            {sending ? 'Making your sticker…' : 'Send sound sticker'}
          </Button>
          {blocker && !sending && <p className="footnote centered">{blocker}</p>}
        </div>
      </form>
      </AutoHeight>
    </section>
  );
}
