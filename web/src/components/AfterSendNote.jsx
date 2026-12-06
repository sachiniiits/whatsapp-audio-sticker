import { useState } from 'react';
import { track } from '../analytics.js';
import { engagement, ISSUES_URL, REPO_URL } from '../engagement.js';
import { Button, CloseIcon } from '../ui.jsx';

const StarIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="ask-star">
    <path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z" />
  </svg>
);

const SHARE = {
  title: 'WhatsApp Audio Stickers',
  text: 'Make WhatsApp stickers with sound, right in your browser.',
};

/** Shown once after a successful send: star on GitHub, share, or not now. */
export default function AfterSendNote({ onClose }) {
  const [phase, setPhase] = useState('asking'); // asking | thanks
  const [shareNote, setShareNote] = useState('');

  function star() {
    track('Star clicked');
    engagement.starred();
    setPhase('thanks');
    setTimeout(onClose, 2600);
  }

  function notNow() {
    track('Star dismissed');
    engagement.notNow();
    onClose();
  }

  async function share() {
    const data = { ...SHARE, url: window.location.origin };
    try {
      if (navigator.share) {
        await navigator.share(data);
        setShareNote('Thanks for sharing!');
        track('Shared', { via: 'share sheet' });
      } else {
        await navigator.clipboard.writeText(`${data.text} ${data.url}`);
        setShareNote('Link copied. Paste it to a friend.');
        track('Shared', { via: 'copied link' });
      }
    } catch (err) {
      if (err?.name !== 'AbortError') setShareNote('Couldn’t share from here. Copy the address from the address bar instead.');
    }
  }

  if (phase === 'thanks') {
    return (
      <div className="ask swap-in" role="status">
        <div className="ask-head">
          <span className="ask-icon">
            <StarIcon />
          </span>
          <div>
            <b>Thank you!</b>
            <p>Every star helps more people find it.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="ask swap-in" aria-labelledby="ask-title">
      <div className="ask-head">
        <span className="ask-icon">
          <StarIcon />
        </span>
        <div>
          <b id="ask-title">Enjoying it?</b>
          <p>A star on GitHub helps others find it.</p>
        </div>
        <button type="button" className="ask-close" aria-label="Not now" onClick={notNow}>
          <CloseIcon />
        </button>
      </div>
      <div className="ask-actions">
        <a className="btn btn-blue" href={REPO_URL} target="_blank" rel="noopener noreferrer" onClick={star}>
          Star on GitHub
        </a>
        <Button variant="grey" onClick={share}>
          Share with a friend
        </Button>
      </div>
      {shareNote && <p className="hint ok">{shareNote}</p>}
      <div className="ask-foot">
        <button type="button" className="text-button" onClick={notNow}>
          Not now
        </button>
        <a className="text-button" href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
          Something not right? Tell us
        </a>
      </div>
    </section>
  );
}
