import { useEffect, useMemo, useRef, useState } from 'react';
import { MAX_SECONDS } from '../../media/convert.js';
import { analyzeAudio, extractFrames, formatTime } from '../../media/preview.js';
import { Segmented } from '../../ui.jsx';
import CropStage, { MAX_ZOOM, MIN_ZOOM } from './CropStage.jsx';
import { AudioWindow, TrimTimeline } from './Timeline.jsx';

export const DEFAULT_LENGTH = 10;
export const initialEdit = () => ({
  start: 0,
  end: 0,
  mode: 'fill',
  crop: { cx: 0.5, cy: 0.5, zoom: 1 },
  audio: { kind: 'video', file: null, start: 0, duration: 0, peaks: null, error: null },
});

const FRAMING = [
  { value: 'fill', label: 'Fill' },
  { value: 'fit', label: 'Fit' },
];
const SOUND = [
  { value: 'video', label: 'Video sound' },
  { value: 'file', label: 'Upload audio' },
  { value: 'none', label: 'No sound' },
];
const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm|weba|amr|3gp|mp4)$/i;
const MAX_AUDIO_MB = 50;

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="icon-fill">
    <path d="M8 5.5v13l10.5-6.5z" />
  </svg>
);
const PauseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="icon-fill">
    <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
  </svg>
);
const MinusIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="icon">
    <path d="M5 10h10" />
  </svg>
);
const PlusIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="icon">
    <path d="M5 10h10M10 5v10" />
  </svg>
);
const MusicIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="icon-lg">
    <path d="M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0a3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0a3 3 0 0 1 6 0z" />
  </svg>
);

/**
 * WhatsApp-style sticker editor: pick the part of the video (up to MAX_SECONDS), frame the
 * square, and choose the sound (the video's, an uploaded file's window, or none).
 */
export default function StickerEditor({ url, edit, onEditChange, meta, onMetaChange }) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const [frames, setFrames] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(null);
  const [audioCurrent, setAudioCurrent] = useState(null);
  const raf = useRef(0);
  const editRef = useRef(edit);
  editRef.current = edit;

  const audioUrl = useMemo(() => (edit.audio.file ? URL.createObjectURL(edit.audio.file) : ''), [edit.audio.file]);
  useEffect(() => () => audioUrl && URL.revokeObjectURL(audioUrl), [audioUrl]);

  const patch = (changes) => onEditChange({ ...editRef.current, ...changes });
  const patchAudio = (changes) => patch({ audio: { ...editRef.current.audio, ...changes } });
  const length = Math.max(0, edit.end - edit.start);

  // Filmstrip, filled in progressively.
  useEffect(() => {
    const ctrl = new AbortController();
    setFrames([]);
    extractFrames(url, {
      count: 10,
      signal: ctrl.signal,
      onFrame: (i, src) => setFrames((f) => {
        const next = f.slice();
        next[i] = src;
        return next;
      }),
    }).catch(() => {});
    return () => ctrl.abort();
  }, [url]);

  function onLoadedMetadata(e) {
    const v = e.currentTarget;
    const duration = Number.isFinite(v.duration) ? v.duration : 0;
    onMetaChange({ duration, width: v.videoWidth, height: v.videoHeight });
    onEditChange({ ...editRef.current, start: 0, end: Math.min(duration, DEFAULT_LENGTH) });
    v.currentTime = Math.min(0.05, duration / 2);
  }

  // Keep the uploaded-audio window inside the file when the sticker length changes.
  useEffect(() => {
    const a = edit.audio;
    if (a.kind === 'file' && a.duration) {
      const maxStart = Math.max(0, a.duration - length);
      if (a.start > maxStart) patchAudio({ start: maxStart });
    }
  }, [length, edit.audio.duration]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Preview playback: the selected part, looping, with the chosen sound ----
  function stop() {
    cancelAnimationFrame(raf.current);
    videoRef.current?.pause();
    audioRef.current?.pause();
    setPlaying(false);
    setCurrent(null);
    setAudioCurrent(null);
  }

  function restartFrom() {
    const e = editRef.current;
    const v = videoRef.current;
    const a = audioRef.current;
    v.currentTime = e.start;
    if (e.audio.kind === 'file' && a) a.currentTime = e.audio.start;
  }

  async function play() {
    const v = videoRef.current;
    if (!v || !meta.duration) return;
    const e = editRef.current;
    v.muted = e.audio.kind !== 'video';
    restartFrom();
    try {
      await v.play();
      if (e.audio.kind === 'file' && audioRef.current) await audioRef.current.play();
    } catch {
      return;
    }
    setPlaying(true);
    const tick = () => {
      const now = editRef.current;
      if (v.currentTime >= now.end - 0.02 || v.ended) restartFrom();
      setCurrent(v.currentTime);
      if (now.audio.kind === 'file' && audioRef.current) {
        const a = audioRef.current;
        if (a.currentTime >= now.audio.start + (now.end - now.start)) a.currentTime = now.audio.start;
        setAudioCurrent(a.currentTime);
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }

  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // Changing the sound source while playing: restart so the right sound plays.
  useEffect(() => {
    if (playing) {
      stop();
    }
  }, [edit.audio.kind, edit.audio.file]); // eslint-disable-line react-hooks/exhaustive-deps

  function scrub(t) {
    if (t === null) return;
    if (playing) stop();
    if (videoRef.current) videoRef.current.currentTime = t;
  }

  async function chooseAudio(file) {
    if (!file) return;
    stop();
    const looksLikeAudio = file.type.startsWith('audio/') || AUDIO_EXT.test(file.name);
    if (!looksLikeAudio) {
      patchAudio({ kind: 'file', file: null, error: 'That isn’t an audio file. Try MP3, M4A, WAV or OGG.' });
      return;
    }
    if (file.size > MAX_AUDIO_MB * 1024 * 1024) {
      patchAudio({ kind: 'file', file: null, error: `That audio file is over ${MAX_AUDIO_MB} MB.` });
      return;
    }
    patchAudio({ kind: 'file', file, start: 0, duration: 0, peaks: null, error: null, loading: true });
    try {
      const { duration, peaks } = await analyzeAudio(file);
      onEditChange({ ...editRef.current, audio: { kind: 'file', file, start: 0, duration, peaks, error: null, loading: false } });
    } catch (err) {
      onEditChange({ ...editRef.current, audio: { kind: 'file', file: null, start: 0, duration: 0, peaks: null, error: err.message, loading: false } });
    }
  }

  const zoomPct = ((edit.crop.zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100;
  const a = edit.audio;

  return (
    <div className="editor">
      {/* 1. Frame */}
      <div className="editor-section">
        <div className="editor-row">
          <span className="field-label inline">Framing</span>
          <Segmented options={FRAMING} value={edit.mode} onChange={(mode) => patch({ mode })} label="Framing" />
        </div>
        <div className="crop-wrap">
          <CropStage
            videoRef={videoRef}
            src={url}
            mode={edit.mode}
            crop={edit.crop}
            onCropChange={(crop) => patch({ crop })}
            videoSize={meta}
            onLoadedMetadata={onLoadedMetadata}
          />
          <button type="button" className="play-button" onClick={playing ? stop : play} aria-label={playing ? 'Pause preview' : 'Play preview'}>
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
        </div>
        {edit.mode === 'fill' ? (
          <div className="zoom-row swap-in" key="zoom">
            <button type="button" className="icon-button" aria-label="Zoom out" onClick={() => patch({ crop: { ...edit.crop, zoom: Math.max(MIN_ZOOM, edit.crop.zoom / 1.15) } })}>
              <MinusIcon />
            </button>
            <input
              type="range"
              className="slider"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step="0.01"
              value={edit.crop.zoom}
              style={{ '--fill': `${zoomPct}%` }}
              onChange={(e) => patch({ crop: { ...edit.crop, zoom: Number(e.target.value) } })}
              aria-label="Zoom"
            />
            <button type="button" className="icon-button" aria-label="Zoom in" onClick={() => patch({ crop: { ...edit.crop, zoom: Math.min(MAX_ZOOM, edit.crop.zoom * 1.15) } })}>
              <PlusIcon />
            </button>
          </div>
        ) : (
          <p className="hint centered-hint swap-in" key="fit">The whole video, with see-through edges.</p>
        )}
        <p className="footnote centered">{edit.mode === 'fill' ? 'Drag to position. Pinch, scroll or use the slider to zoom.' : 'Switch to Fill to crop and position.'}</p>
      </div>

      {/* 2. Trim */}
      <div className="editor-section">
        <span className="field-label">Clip</span>
        {meta.duration > 0 ? (
          <TrimTimeline
            duration={meta.duration}
            start={edit.start}
            end={edit.end}
            onChange={({ start, end }) => patch({ start, end })}
            onScrub={scrub}
            frames={frames}
            current={current}
            maxLength={MAX_SECONDS}
          />
        ) : (
          <div className="timeline-loading" />
        )}
        <p className="hint">Drag the handles to choose up to {MAX_SECONDS} seconds. Shorter clips look smoother.</p>
      </div>

      {/* 3. Sound */}
      <div className="editor-section">
        <span className="field-label">Sound</span>
        <Segmented options={SOUND} value={a.kind} onChange={(kind) => patchAudio({ kind })} label="Sound" />
        {a.kind === 'video' && <p className="hint swap-in" key="video">Uses the sound from the selected part of the video.</p>}
        {a.kind === 'none' && <p className="hint swap-in" key="none">The sticker will be silent.</p>}
        {a.kind === 'file' && (
          <div className="audio-picker swap-in" key="file">
            <label className={`audio-file ${a.file ? 'has-file' : ''}`}>
              <input type="file" className="sr-only" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" onChange={(e) => chooseAudio(e.target.files?.[0])} />
              <span className="audio-file-icon">
                <MusicIcon />
              </span>
              <span className="drop-text">
                <b>{a.file ? a.file.name : 'Choose an audio file'}</b>
                <small>{a.loading ? 'Reading the audio…' : a.file ? `${formatTime(a.duration)} · Tap to choose a different one` : 'MP3, M4A, WAV or OGG · up to 50 MB'}</small>
              </span>
            </label>
            {a.error && <p className="hint bad" role="alert">{a.error}</p>}
            {a.file && a.duration > 0 && (
              <>
                <AudioWindow
                  duration={a.duration}
                  windowLength={length}
                  start={a.start}
                  onChange={(start) => {
                    if (playing) stop();
                    patchAudio({ start });
                  }}
                  peaks={a.peaks}
                  current={audioCurrent}
                />
                <p className="hint">Slide the highlighted part to pick which {length.toFixed(1)} seconds play with the sticker.</p>
              </>
            )}
          </div>
        )}
        {audioUrl && <audio ref={audioRef} src={audioUrl} preload="auto" />}
      </div>
    </div>
  );
}
