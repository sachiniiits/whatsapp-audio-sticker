import { useState } from 'react';
import { api } from '../api.js';
import ThemeToggle from '../theme.jsx';
import { useStudio } from '../useStudio.js';
import { WaveIcon } from '../ui.jsx';
import ConnectCard from './ConnectCard.jsx';
import CreateCard from './CreateCard.jsx';
import FeedbackSheet from './FeedbackSheet.jsx';

const FAQ = [
  {
    q: 'How do I make a WhatsApp sticker with sound?',
    a: 'Connect your WhatsApp by scanning the code, choose a video with sound (up to 25 seconds), enter a number with its country code and tap Send. The animated sticker arrives in that chat with its audio.',
  },
  {
    q: 'Can I send it to myself?',
    a: 'Yes. Enter your own number and the sticker lands in your “Message yourself” chat, where you can forward it to anyone.',
  },
  {
    q: 'Why is there no sound?',
    a: 'Sticker sound plays on up to date WhatsApp for Android when you tap the sticker. WhatsApp on iPhone, Web and Desktop currently show the animation only.',
  },
  {
    q: 'Which videos work best?',
    a: 'Short clips of 5 to 10 seconds with one clear subject. Long or busy clips need fewer frames per second to fit WhatsApp’s 500 KB limit, so they look choppier.',
  },
  {
    q: 'Is my WhatsApp safe?',
    a: 'Your login stays in the server’s memory, tied to this browser only, and is dropped when you unlink, after 30 idle minutes or when the server restarts. Unofficial connections can still risk account limits, so consider a secondary number.',
  },
];

export default function Studio({ canSignOut, onSignedOut }) {
  const studio = useStudio({ onUnauthorized: onSignedOut });
  const [feedbackFor, setFeedbackFor] = useState(null);
  const connected = studio.status.state === 'connected';

  async function signOut() {
    await api.logout().catch(() => {});
    onSignedOut();
  }

  return (
    <div className="page">
      <header className="navbar">
        <div className="navbar-inner">
          <a className="brand" href="#top" aria-label="Sound Sticker home">
            <span className="app-mark">
              <WaveIcon />
            </span>
            <span>Sound Sticker</span>
          </a>
          <div className="navbar-actions">
            <span className={`pill ${connected ? 'on' : ''}`}>
              <span className="pill-dot" aria-hidden="true" />
              {connected ? 'WhatsApp connected' : studio.online ? 'Not connected' : 'Offline'}
            </span>
            {canSignOut && (
              <button type="button" className="text-button" onClick={signOut}>
                Sign out
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="content" id="top">
        <section className="hero glide">
          <h1 className="large-title">Stickers that speak.</h1>
          <p className="lead">Turn a favourite clip into an animated WhatsApp sticker with its sound attached, then send it straight to any chat.</p>
          <ol className="steps" aria-label="How it works">
            <li>
              <span className="step-n">1</span>
              <span>
                <b>Connect</b>
                <small>Scan once from Linked devices</small>
              </span>
            </li>
            <li>
              <span className="step-n">2</span>
              <span>
                <b>Pick a clip</b>
                <small>Up to 25 seconds, with sound</small>
              </span>
            </li>
            <li>
              <span className="step-n">3</span>
              <span>
                <b>Send</b>
                <small>Any number, or your own</small>
              </span>
            </li>
          </ol>
        </section>

        <div className="studio-grid">
          <ConnectCard studio={studio} />
          <CreateCard studio={studio} onSent={setFeedbackFor} />
        </div>

        <section className="faq" aria-labelledby="faq-title">
          <h2 className="title-3" id="faq-title">Questions</h2>
          <div className="list grouped">
            {FAQ.map((item) => (
              <details key={item.q} className="disclosure">
                <summary>
                  <span>{item.q}</span>
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="chevron">
                    <path d="M7.5 5l5 5-5 5" />
                  </svg>
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <footer className="footer">
          <p className="footnote">Unofficial community project. WhatsApp is a trademark of Meta. Unofficial automation can risk account limits, so use a secondary number if you’re unsure.</p>
          {studio.visits !== null && <p className="caption">{studio.visits.toLocaleString()} visits</p>}
        </footer>
      </main>

      {feedbackFor && <FeedbackSheet sendId={feedbackFor} onClose={() => setFeedbackFor(null)} />}
    </div>
  );
}
