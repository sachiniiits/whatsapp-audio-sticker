import { useEffect, useRef, useState } from 'react';
import { formatTime } from '../../media/preview.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/**
 * Drag helper: calls onMove(deltaSeconds, startState) while a pointer is held down.
 */
function useDrag(trackRef, duration) {
  return (e, onMove, onEnd) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture?.(e.pointerId);
    const x0 = e.clientX;
    const width = trackRef.current.getBoundingClientRect().width || 1;
    const move = (ev) => onMove(((ev.clientX - x0) / width) * duration);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      onEnd?.();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
}

/** Video trim: filmstrip with a selection between two handles (max `maxLength` seconds). */
export function TrimTimeline({ duration, start, end, onChange, onScrub, frames, current, maxLength, minLength = 0.5 }) {
  const trackRef = useRef(null);
  const width = useWidth(trackRef);
  const drag = useDrag(trackRef, duration);
  const maxLen = Math.min(maxLength, duration);
  const x = (t) => (duration ? (t / duration) * 100 : 0);

  const set = (s, e2, scrubAt) => {
    onChange({ start: Math.round(s * 1000) / 1000, end: Math.round(e2 * 1000) / 1000 });
    if (scrubAt !== undefined) onScrub?.(scrubAt);
  };

  const startDrag = (e, which) => {
    const s0 = start;
    const e0 = end;
    drag(
      e,
      (dt) => {
        if (which === 'start') {
          const s = clamp(s0 + dt, Math.max(0, e0 - maxLen), e0 - minLength);
          set(s, e0, s);
        } else if (which === 'end') {
          const e2 = clamp(e0 + dt, s0 + minLength, Math.min(duration, s0 + maxLen));
          set(s0, e2, Math.max(s0, e2 - 0.05));
        } else {
          const len = e0 - s0;
          const s = clamp(s0 + dt, 0, duration - len);
          set(s, s + len, s);
        }
      },
      () => onScrub?.(null),
    );
  };

  // Tap on the strip outside the selection: move the selection there.
  const onTrackDown = (e) => {
    if (e.target.closest('.trim-selection, .trim-handle')) return;
    const rect = trackRef.current.getBoundingClientRect();
    const t = ((e.clientX - rect.left) / rect.width) * duration;
    const len = end - start;
    const s = clamp(t - len / 2, 0, duration - len);
    set(s, s + len, s);
  };

  const keyHandler = (which) => (e) => {
    const step = e.shiftKey ? 1 : 0.1;
    const dir = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0;
    if (!dir) return;
    e.preventDefault();
    if (which === 'start') set(clamp(start + dir * step, Math.max(0, end - maxLen), end - minLength), end, start + dir * step);
    else set(start, clamp(end + dir * step, start + minLength, Math.min(duration, start + maxLen)), end + dir * step);
  };

  const frameCount = Math.max(1, frames.length || 10);
  return (
    <div className="timeline">
      <div className="timeline-track trim-track" ref={trackRef} onPointerDown={onTrackDown}>
        <div className="trim-frames" style={{ gridTemplateColumns: `repeat(${frameCount}, 1fr)` }}>
          {Array.from({ length: frameCount }, (_, i) =>
            frames[i] ? <img key={i} src={frames[i]} alt="" draggable="false" /> : <span key={i} className="frame-placeholder" />,
          )}
        </div>
        <div className="timeline-dim dim-left" style={{ left: 0, width: `${x(start)}%` }} />
        <div className="timeline-dim dim-right" style={{ left: `${x(end)}%`, right: 0 }} />
        <div
          className="trim-selection"
          style={{ left: `${x(start)}%`, width: `${x(end) - x(start)}%` }}
          onPointerDown={(e) => startDrag(e, 'move')}
          aria-hidden="true"
        >
          {current !== null && current >= start && current <= end && width > 0 && (
            <span className="playhead" style={{ left: `${((current - start) / (end - start || 1)) * 100}%` }} />
          )}
        </div>
        <button
          type="button"
          className="trim-handle start"
          style={{ left: `${x(start)}%` }}
          role="slider"
          aria-label="Start of the sticker"
          aria-valuemin={0}
          aria-valuemax={Number(duration.toFixed(1))}
          aria-valuenow={Number(start.toFixed(1))}
          aria-valuetext={formatTime(start)}
          onPointerDown={(e) => startDrag(e, 'start')}
          onKeyDown={keyHandler('start')}
        >
          <i />
        </button>
        <button
          type="button"
          className="trim-handle end"
          style={{ left: `${x(end)}%` }}
          role="slider"
          aria-label="End of the sticker"
          aria-valuemin={0}
          aria-valuemax={Number(duration.toFixed(1))}
          aria-valuenow={Number(end.toFixed(1))}
          aria-valuetext={formatTime(end)}
          onPointerDown={(e) => startDrag(e, 'end')}
          onKeyDown={keyHandler('end')}
        >
          <i />
        </button>
      </div>
      <div className="timeline-meta">
        <span>{formatTime(start)}</span>
        <b>{(end - start).toFixed(1)} s{end - start >= maxLen - 0.05 && maxLen === maxLength ? ' (max)' : ''}</b>
        <span>{formatTime(end)}</span>
      </div>
    </div>
  );
}

/** Uploaded audio: a fixed-length window (the sticker's length) you slide along the waveform. */
export function AudioWindow({ duration, windowLength, start, onChange, peaks, current }) {
  const trackRef = useRef(null);
  const drag = useDrag(trackRef, duration);
  const len = Math.min(windowLength, duration);
  const maxStart = Math.max(0, duration - len);
  const x = (t) => (duration ? (t / duration) * 100 : 0);
  const set = (s) => onChange(Math.round(clamp(s, 0, maxStart) * 1000) / 1000);

  const onTrackDown = (e) => {
    if (e.target.closest('.audio-window')) return;
    const rect = trackRef.current.getBoundingClientRect();
    set(((e.clientX - rect.left) / rect.width) * duration - len / 2);
  };

  const bars = peaks || Array.from({ length: 80 }, () => 0.35);
  return (
    <div className="timeline">
      <div className="timeline-track audio-track" ref={trackRef} onPointerDown={onTrackDown}>
        <div className="audio-bars" aria-hidden="true">
          {bars.map((p, i) => (
            <span key={i} style={{ height: `${Math.max(6, p * 100)}%` }} />
          ))}
        </div>
        <div className="timeline-dim dim-left" style={{ left: 0, width: `${x(start)}%` }} />
        <div className="timeline-dim dim-right" style={{ left: `${x(start + len)}%`, right: 0 }} />
        <div
          className="audio-window"
          role="slider"
          tabIndex={0}
          aria-label="Part of the audio to use"
          aria-valuemin={0}
          aria-valuemax={Number(maxStart.toFixed(1))}
          aria-valuenow={Number(start.toFixed(1))}
          aria-valuetext={`${formatTime(start)} to ${formatTime(start + len)}`}
          style={{ left: `${x(start)}%`, width: `${x(len)}%` }}
          onPointerDown={(e) => {
            const s0 = start;
            drag(e, (dt) => set(s0 + dt));
          }}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 1 : 0.1;
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              set(start - step);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              set(start + step);
            }
          }}
        >
          {current !== null && current >= start && current <= start + len && (
            <span className="playhead" style={{ left: `${((current - start) / (len || 1)) * 100}%` }} />
          )}
        </div>
      </div>
      <div className="timeline-meta">
        <span>{formatTime(start)}</span>
        <b>{len.toFixed(1)} s of {formatTime(duration)}</b>
        <span>{formatTime(start + len)}</span>
      </div>
    </div>
  );
}
