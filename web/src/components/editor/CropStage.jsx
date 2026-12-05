import { useEffect, useRef, useState } from 'react';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

/**
 * The square the sticker will show. In "fill" mode the source is cropped to a square
 * (centre cx, cy in 0..1 of the source, zoom >= 1); in "fit" mode the whole frame is shown
 * with transparent padding.
 */
export function cropRect({ width, height }, { cx, cy, zoom }) {
  const side = Math.min(width, height) / zoom;
  const x = clamp(cx * width - side / 2, 0, width - side);
  const y = clamp(cy * height - side / 2, 0, height - side);
  return { x, y, size: side };
}

/** Clamp the centre so the crop square stays inside the frame. */
function clampCenter(size, crop) {
  const { x, y, size: side } = cropRect(size, crop);
  return { ...crop, cx: (x + side / 2) / size.width, cy: (y + side / 2) / size.height };
}

export default function CropStage({ videoRef, src, mode, crop, onCropChange, videoSize, onLoadedMetadata }) {
  const stageRef = useRef(null);
  const [stage, setStage] = useState(0);
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const cropRef = useRef(crop);
  cropRef.current = crop;

  useEffect(() => {
    if (!stageRef.current) return undefined;
    const ro = new ResizeObserver(([entry]) => setStage(entry.contentRect.width));
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  const ready = videoSize.width > 0 && stage > 0;
  let style = { opacity: 0 };
  if (ready && mode === 'fill') {
    const scale = (stage / Math.min(videoSize.width, videoSize.height)) * crop.zoom;
    const { x, y } = cropRect(videoSize, crop);
    style = { width: videoSize.width * scale, height: videoSize.height * scale, transform: `translate(${-x * scale}px, ${-y * scale}px)` };
  } else if (ready) {
    const scale = stage / Math.max(videoSize.width, videoSize.height);
    const w = videoSize.width * scale;
    const h = videoSize.height * scale;
    style = { width: w, height: h, transform: `translate(${(stage - w) / 2}px, ${(stage - h) / 2}px)` };
  }

  const scaleNow = () => (stage / Math.min(videoSize.width, videoSize.height)) * cropRef.current.zoom;

  function update(next) {
    onCropChange(clampCenter(videoSize, next));
  }

  function onPointerDown(e) {
    if (mode !== 'fill' || !ready) return;
    e.preventDefault();
    stageRef.current.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setDragging(true);
    startGesture();
  }

  function startGesture() {
    const pts = [...pointers.current.values()];
    const c = cropRef.current;
    const { x, y, size } = cropRect(videoSize, c);
    if (pts.length >= 2) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      gesture.current = { type: 'pinch', d0: d || 1, zoom0: c.zoom, cx0: (x + size / 2) / videoSize.width, cy0: (y + size / 2) / videoSize.height };
    } else if (pts.length === 1) {
      gesture.current = { type: 'pan', x0: pts[0].x, y0: pts[0].y, cx0: (x + size / 2) / videoSize.width, cy0: (y + size / 2) / videoSize.height };
    }
  }

  function onPointerMove(e) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    const pts = [...pointers.current.values()];
    if (g.type === 'pan' && pts.length === 1) {
      const s = scaleNow();
      // Content follows the finger: dragging right reveals more of the left side.
      update({ ...cropRef.current, cx: g.cx0 - (pts[0].x - g.x0) / s / videoSize.width, cy: g.cy0 - (pts[0].y - g.y0) / s / videoSize.height });
    } else if (g.type === 'pinch' && pts.length >= 2) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      update({ cx: g.cx0, cy: g.cy0, zoom: clamp(g.zoom0 * (d / g.d0), MIN_ZOOM, MAX_ZOOM) });
    }
  }

  function onPointerUp(e) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      setDragging(false);
      gesture.current = null;
    } else {
      startGesture();
    }
  }

  function onWheel(e) {
    if (mode !== 'fill' || !ready) return;
    e.preventDefault();
    const c = cropRef.current;
    update({ ...c, zoom: clamp(c.zoom * Math.exp(-e.deltaY * 0.0015), MIN_ZOOM, MAX_ZOOM) });
  }

  // React's onWheel is passive; attach a non-passive listener so the page doesn't scroll.
  const wheelRef = useRef(onWheel);
  wheelRef.current = onWheel;
  useEffect(() => {
    const el = stageRef.current;
    const handler = (e) => wheelRef.current(e);
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, []);

  function onKeyDown(e) {
    if (mode !== 'fill' || !ready) return;
    const step = (e.shiftKey ? 0.05 : 0.01) / crop.zoom;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      update({ ...crop, cx: crop.cx + moves[e.key][0], cy: crop.cy + moves[e.key][1] });
    } else if (e.key === '+' || e.key === '=') {
      update({ ...crop, zoom: clamp(crop.zoom * 1.1, MIN_ZOOM, MAX_ZOOM) });
    } else if (e.key === '-') {
      update({ ...crop, zoom: clamp(crop.zoom / 1.1, MIN_ZOOM, MAX_ZOOM) });
    }
  }

  return (
    <div
      ref={stageRef}
      className={`crop-stage ${mode} ${dragging ? 'dragging' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      tabIndex={mode === 'fill' ? 0 : -1}
      role="group"
      aria-label={mode === 'fill' ? 'Sticker framing. Drag to position, pinch or scroll to zoom, or use arrow keys and plus or minus.' : 'Sticker framing: whole video'}
    >
      <video
        ref={videoRef}
        src={src}
        playsInline
        muted
        preload="auto"
        style={style}
        onLoadedMetadata={onLoadedMetadata}
        draggable="false"
      />
      {mode === 'fill' && <span className={`crop-grid ${dragging ? 'show' : ''}`} aria-hidden="true" />}
    </div>
  );
}
