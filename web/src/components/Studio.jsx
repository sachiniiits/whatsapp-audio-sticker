import ThemeToggle from '../theme.jsx';
import { Disclosure, WaveIcon } from '../ui.jsx';
import { useWhatsApp } from '../useWhatsApp.js';
import ConnectCard from './ConnectCard.jsx';
import ShareButton, { GitHubLink, ShareLink, Toaster } from './ShareButton.jsx';
import CreateCard from './CreateCard.jsx';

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
    q: 'Where does my video go?',
    a: 'Nowhere but WhatsApp. The conversion runs on your own device, inside this browser tab, and the finished sticker goes straight from here to WhatsApp, end to end encrypted like any other message. There is no server in between. We only count anonymous visits with Vercel Analytics, which uses no cookies.',
  },
  {
    q: 'Is my WhatsApp safe?',
    a: 'Your login is stored only in this browser on this device. Unlink any time to delete it, or remove it from Linked devices on your phone. Unofficial connections can still risk account limits, so consider a secondary number.',
  },
  {
    q: 'Why is the first sticker slower?',
    a: 'The first time, your browser downloads the video converter (about 32 MB). After that it is cached, and conversions start right away. Keep this tab open while a sticker is sending.',
  },
];

export default function Studio() {
  const studio = useWhatsApp();
  const connected = studio.status.state === 'connected';

  return (
    <div className="page">
      <header className="navbar">
        <div className="navbar-inner">
          <a className="brand" href="#top" aria-label="WhatsApp Audio Stickers home">
            <span className="app-mark">
              <WaveIcon />
            </span>
            <span>WhatsApp Audio Stickers</span>
          </a>
          <div className="navbar-actions">
            <span className={`pill ${connected ? 'on' : ''}`}>
              <span className="pill-dot" aria-hidden="true" />
              {connected ? 'WhatsApp connected' : 'Not connected'}
            </span>
            <GitHubLink />
            <ShareButton />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="content" id="top">
        <section className="hero glide">
          <h1 className="large-title">Create stickers with sound.</h1>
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
          <CreateCard studio={studio} />
        </div>

        <section className="faq" aria-labelledby="faq-title">
          <h2 className="title-3" id="faq-title">Questions</h2>
          <div className="list grouped">
            {FAQ.map((item) => (
              <Disclosure key={item.q} summary={item.q}>
                <p>{item.a}</p>
              </Disclosure>
            ))}
          </div>
        </section>

        <footer className="footer">
          <div className="footer-links">
            <ShareLink />
            <GitHubLink variant="text" />
          </div>
          <p className="footnote">Runs entirely on your device. Your videos and login never reach us; we only count anonymous visits.</p>
          <p className="caption">Unofficial community project. WhatsApp is a trademark of Meta. Unofficial automation can risk account limits, so use a secondary number if you’re unsure.</p>
        </footer>
      </main>

      <Toaster />
    </div>
  );
}
