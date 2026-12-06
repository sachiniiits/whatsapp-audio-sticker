import { useEffect, useState } from 'react';
import { SHARE_MESSAGES, shareSite, showToast } from '../share.js';

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
    <path d="M12 3.5v11M8 7.5l4-4 4 4" />
    <path d="M7.5 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1.5" />
  </svg>
);

async function share(from) {
  const result = await shareSite(from);
  if (SHARE_MESSAGES[result]) showToast(SHARE_MESSAGES[result]);
}

/** Round icon button for the navbar. */
export default function ShareButton() {
  return (
    <button type="button" className="theme-toggle share-button" onClick={() => share('navbar')} aria-label="Share this site" title="Share this site">
      <ShareIcon />
    </button>
  );
}

/** Text link for the footer. */
export function ShareLink() {
  return (
    <button type="button" className="text-button" onClick={() => share('footer')}>
      <ShareIcon />
      Share with a friend
    </button>
  );
}

/** Shows messages from showToast() at the bottom of the screen. */
export function Toaster() {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    let leave;
    let remove;
    const onToast = (e) => {
      clearTimeout(leave);
      clearTimeout(remove);
      setToast({ text: e.detail, id: Date.now(), leaving: false });
      leave = setTimeout(() => setToast((t) => t && { ...t, leaving: true }), 2400);
      remove = setTimeout(() => setToast(null), 2750);
    };
    window.addEventListener('ss-toast', onToast);
    return () => {
      window.removeEventListener('ss-toast', onToast);
      clearTimeout(leave);
      clearTimeout(remove);
    };
  }, []);
  return (
    <div className="toaster" aria-live="polite" role="status">
      {toast && (
        <div key={toast.id} className={`toast ${toast.leaving ? 'leaving' : ''}`}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
