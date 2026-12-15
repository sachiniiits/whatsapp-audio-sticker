// Hidden page (?diagnostics) that shows how stickers sent from your phone are built, so people
// on devices we can't test (such as iPhone) can paste a report into a GitHub issue.
import { useEffect, useState } from 'react';
import ThemeToggle from '../theme.jsx';
import { Button, CheckIcon, WaveIcon } from '../ui.jsx';
import { useWhatsApp } from '../useWhatsApp.js';
import ConnectCard from './ConnectCard.jsx';

let loaded = null;
const loadCapture = () => {
  loaded ??= Promise.all([import('../diag/capture.js'), import('../wa/client.js')]);
  return loaded;
};

function CopyButton({ text, label, variant = 'grey', full = false }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the report is still on screen to select */
    }
  }
  return (
    <Button variant={variant} className={full ? 'btn-full' : ''} onClick={copy}>
      {copied && <CheckIcon />}
      {copied ? 'Copied' : label}
    </Button>
  );
}

function useReports() {
  const [state, setState] = useState({ reports: [], text: null });
  useEffect(() => {
    let stop = () => {};
    let cancelled = false;
    loadCapture().then(([capture, client]) => {
      if (cancelled) return;
      const { diagnostics, reportMarkdown, reportText } = capture;
      const update = () => setState({ reports: diagnostics.reports, text: { reportMarkdown, reportText } });
      diagnostics.addEventListener('change', update);
      const detach = diagnostics.start(client.whatsapp);
      if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo') && !diagnostics.reports.length) {
        diagnostics.addDemo();
        diagnostics.addDemo();
      }
      update();
      stop = () => {
        diagnostics.removeEventListener('change', update);
        detach();
      };
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, []);
  return state;
}

export default function Diagnostics() {
  const studio = useWhatsApp();
  const connected = studio.status.state === 'connected';
  const { reports, text } = useReports();

  return (
    <div className="page">
      <header className="navbar">
        <div className="navbar-inner">
          <a className="brand" href="./" aria-label="WhatsApp Audio Stickers home">
            <span className="app-mark">
              <WaveIcon />
            </span>
            <span>WhatsApp Audio Stickers</span>
          </a>
          <div className="navbar-actions">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="content" id="top">
        <section className="hero glide">
          <h1 className="large-title">Sticker diagnostics.</h1>
          <p className="lead">
            See how a sticker sent from your phone is built, then paste the report into a GitHub issue. It helps make sound
            stickers work on phones we can’t test on.
          </p>
        </section>

        <div className="studio-grid">
          <ConnectCard studio={studio} />

          <section className="card glide" aria-labelledby="diag-title">
            <div className="card-head">
              <p className="kicker">Step 2</p>
              <h2 className="title-3" id="diag-title">Send a sticker from your phone</h2>
              <ol className="qr-steps">
                <li>Keep this page open</li>
                <li>On your phone, make a sticker with sound in WhatsApp</li>
                <li>Send it to your own chat, Message yourself</li>
                <li>If you can, also send one without sound, so they can be compared</li>
              </ol>
            </div>

            {!connected && reports.length === 0 && <p className="secondary">Connect WhatsApp first. Reports appear here as you send.</p>}
            {connected && reports.length === 0 && (
              <div className="diag-waiting">
                <span className="spinner" aria-hidden="true" />
                <span>Waiting for a sticker…</span>
              </div>
            )}

            {reports.length > 0 && text && (
              <div className="diag-reports" aria-live="polite">
                {reports.map((r) => (
                  <article key={r.n} className="diag-report swap-in">
                    <div className="diag-report-head">
                      <span>
                        <b>Report {r.n}</b>
                        <small>{r.contents}</small>
                      </span>
                      <CopyButton text={text.reportMarkdown([r])} label="Copy" />
                    </div>
                    <pre className="diag-pre" tabIndex={0}>{text.reportText(r)}</pre>
                  </article>
                ))}
                {reports.length > 1 && <CopyButton text={text.reportMarkdown(reports)} label="Copy all reports" variant="blue" full />}
              </div>
            )}

            <p className="footnote">
              Reports show only how the message is built: field numbers, sizes and file formats. Phone numbers, links, keys and
              message text are removed, and nothing leaves this page unless you copy it.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
