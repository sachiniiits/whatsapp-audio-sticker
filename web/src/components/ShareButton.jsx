import { useEffect, useState } from 'react';
import { track } from '../analytics.js';
import { REPO_URL } from '../engagement.js';
import { SHARE_MESSAGES, shareSite, showToast } from '../share.js';

const GitHubIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="icon github-icon">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
  </svg>
);

/** GitHub repo link: round icon for the navbar, or a text link for the footer. */
export function GitHubLink({ variant = 'icon' }) {
  const from = variant === 'icon' ? 'navbar' : 'footer';
  const onClick = () => track('GitHub opened', { from });
  if (variant === 'icon') {
    return (
      <a className="theme-toggle share-button github-nav" href={REPO_URL} target="_blank" rel="noopener noreferrer" onClick={onClick} aria-label="View the code on GitHub (opens in a new tab)" title="View on GitHub">
        <GitHubIcon />
      </a>
    );
  }
  return (
    <a className="text-button" href={REPO_URL} target="_blank" rel="noopener noreferrer" onClick={onClick}>
      <GitHubIcon />
      View on GitHub
    </a>
  );
}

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
