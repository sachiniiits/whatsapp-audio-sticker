import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

/** The one button style: glossy gradient in blue, grey or red. Disabled goes flat. */
export function Button({ variant = 'blue', className = '', children, busy = false, ...props }) {
  return (
    <button type="button" className={`btn btn-${variant} ${className}`} {...props}>
      {busy && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

/**
 * Text field with an inset focus ring. When valid/invalid, the green/red ring replaces
 * the blue one. After 0.8s of focus, a hint explains the expected pattern.
 */
export function Field({ label, value, onChange, hint, validHint, error, valid, inputProps = {}, leading }) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const onFocus = () => {
    setFocused(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShowHint(true), 800);
  };
  const onBlur = () => {
    setFocused(false);
    setTouched(true);
    clearTimeout(timer.current);
    setShowHint(false);
  };

  const showError = Boolean(error) && (touched || !focused || value.length > 3);
  const state = showError ? 'bad' : valid ? 'ok' : focused ? 'focus' : '';
  let message = null;
  if (showError) message = <p className="hint bad" id={`${id}-hint`} role="alert">{error}</p>;
  else if (valid && validHint) message = <p className="hint ok" id={`${id}-hint`}>{validHint}</p>;
  else if (showHint && hint) message = <p className="hint" id={`${id}-hint`}>{hint}</p>;

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className={`input ${state}`}>
        {leading && <span className="input-leading" aria-hidden="true">{leading}</span>}
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={onFocus}
          onBlur={onBlur}
          aria-invalid={showError || undefined}
          aria-describedby={message ? `${id}-hint` : undefined}
          {...inputProps}
        />
      </div>
      {message}
    </div>
  );
}

export function Checkbox({ checked, onChange, children }) {
  return (
    <label className="check-row">
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={`box ${checked ? 'on' : ''}`} aria-hidden="true" />
      <span className="check-text">{children}</span>
    </label>
  );
}

/** iOS-style segmented control; the selection glides between options. */
export function Segmented({ options, value, onChange, label }) {
  const index = options.findIndex((o) => o.value === value);
  return (
    <div className="segmented" role="radiogroup" aria-label={label} style={{ '--count': options.length, '--index': Math.max(0, index) }}>
      {index >= 0 && <span className="segmented-thumb" aria-hidden="true" />}
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const prefersReducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
export const GLIDE = { duration: 450, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };

/**
 * Animates its own height whenever its content grows or shrinks, so swapping panels
 * doesn't make the page jump. Interruptible: a new change starts from the current height.
 */
export function AutoHeight({ children, className = '' }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const last = useRef(null);
  const anim = useRef(null);

  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => {
      const to = inner.current.offsetHeight;
      const from = anim.current ? outer.current.getBoundingClientRect().height : last.current;
      last.current = to;
      if (from === null || Math.abs(from - to) < 1 || prefersReducedMotion()) return;
      anim.current?.cancel();
      outer.current.style.overflow = 'hidden';
      const a = outer.current.animate([{ height: `${from}px` }, { height: `${to}px` }], GLIDE);
      anim.current = a;
      a.onfinish = a.oncancel = () => {
        if (anim.current === a) {
          anim.current = null;
          outer.current && (outer.current.style.overflow = '');
        }
      };
    });
    ro.observe(inner.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outer}>
      <div ref={inner} className={className}>
        {children}
      </div>
    </div>
  );
}

/** <details> that expands and collapses smoothly instead of popping open. */
export function Disclosure({ summary, children }) {
  const detailsRef = useRef(null);
  const bodyRef = useRef(null);
  const anim = useRef(null);
  const [open, setOpen] = useState(false);

  function toggle(e) {
    e.preventDefault();
    const details = detailsRef.current;
    const body = bodyRef.current;
    const opening = !open;
    setOpen(opening);
    if (prefersReducedMotion()) {
      details.open = opening;
      return;
    }
    const from = anim.current ? body.getBoundingClientRect().height : opening ? 0 : body.offsetHeight;
    anim.current?.cancel();
    if (opening) details.open = true;
    const to = opening ? body.scrollHeight : 0;
    const a = body.animate(
      [
        { height: `${from}px`, opacity: opening ? 0 : 1 },
        { height: `${to}px`, opacity: opening ? 1 : 0 },
      ],
      { duration: opening ? 400 : 320, easing: GLIDE.easing },
    );
    anim.current = a;
    a.onfinish = () => {
      anim.current = null;
      if (!opening) details.open = false;
    };
  }

  return (
    <details ref={detailsRef} className={`disclosure ${open ? 'is-open' : ''}`}>
      <summary onClick={toggle}>
        <span>{summary}</span>
        <svg viewBox="0 0 20 20" aria-hidden="true" className="chevron">
          <path d="M7.5 5l5 5-5 5" />
        </svg>
      </summary>
      <div ref={bodyRef} className="disclosure-body">
        {children}
      </div>
    </details>
  );
}

export function Progress({ progress }) {
  if (!progress) return null;
  const pct = Math.max(0, Math.min(100, progress.progress || 0));
  return (
    <div className="progress" role="status" aria-live="polite">
      <div className="progress-meta">
        <span>{progress.message}</span>
        <b>{pct}%</b>
      </div>
      <div className="progress-track" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Notice({ notice, onClose }) {
  if (!notice) return null;
  return (
    <div className={`notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
      <span className="notice-icon" aria-hidden="true">{notice.type === 'success' ? <CheckIcon /> : <AlertIcon />}</span>
      <span className="notice-text">{notice.text}</span>
      {onClose && (
        <button type="button" className="notice-close" aria-label="Dismiss" onClick={onClose}>
          <CloseIcon />
        </button>
      )}
    </div>
  );
}

export const WaveIcon = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true" className="icon-wave">
    <path d="M6 13v6m5-10v14m5-17v20m5-15v10m5-12v14" />
  </svg>
);
export const CheckIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="icon">
    <path d="M5 10.5l3.2 3.2L15 7" />
  </svg>
);
export const AlertIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="icon">
    <path d="M10 6v5m0 3h.01" />
    <circle cx="10" cy="10" r="7.5" />
  </svg>
);
export const CloseIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="icon">
    <path d="M6 6l8 8M14 6l-8 8" />
  </svg>
);
export const UploadIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="icon-lg">
    <path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M4.5 15v3.5a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5V15" />
  </svg>
);
export const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="icon-lg">
    <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
    <path d="M10.5 18.5h3" />
  </svg>
);
export const LockIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="icon-sm">
    <rect x="3" y="7" width="10" height="7" rx="1.5" />
    <path d="M5 7V5a3 3 0 0 1 6 0v2" />
  </svg>
);
export const SpeakerIcon = ({ muted }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="icon">
    <path d="M3.5 8v4h3l4 3.5v-11L6.5 8z" />
    {muted ? <path d="M13.5 8l4 4m0-4l-4 4" /> : <path d="M13.5 7.5a3.5 3.5 0 0 1 0 5M15.5 5.5a6.5 6.5 0 0 1 0 9" />}
  </svg>
);
