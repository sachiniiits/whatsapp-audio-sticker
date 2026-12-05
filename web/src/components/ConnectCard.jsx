import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { Button, Checkbox, LockIcon, Notice, PhoneIcon } from '../ui.jsx';

const STATE_COPY = {
  connected: 'Connected',
  connecting: 'Connecting',
  qr: 'Waiting for your phone',
  error: 'Needs attention',
  disconnected: 'Not connected',
};

export default function ConnectCard({ studio }) {
  const { status, qr, link, unlink } = studio;
  const [agreed, setAgreed] = useState(status.savedLogin);
  const [notice, setNotice] = useState(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const connected = status.state === 'connected';
  const waiting = status.state === 'connecting' || status.state === 'qr';

  useEffect(() => {
    if (!confirmUnlink) return undefined;
    const t = setTimeout(() => setConfirmUnlink(false), 4000);
    return () => clearTimeout(t);
  }, [confirmUnlink]);

  async function onLink() {
    setNotice(null);
    try {
      const s = await link();
      if (s?.state === 'error') setNotice({ type: 'error', text: s.message });
    } catch (err) {
      if (err.status !== 401) setNotice({ type: 'error', text: err.message });
    }
  }

  async function onUnlink() {
    if (!confirmUnlink) {
      setConfirmUnlink(true);
      return;
    }
    setConfirmUnlink(false);
    setNotice(null);
    try {
      await unlink();
    } catch (err) {
      if (err.status !== 401) setNotice({ type: 'error', text: 'Couldn’t unlink. Try again.' });
    }
  }

  let linkLabel = status.savedLogin ? 'Reconnect WhatsApp' : 'Show linking code';
  if (status.state === 'qr') linkLabel = 'Waiting for scan…';
  if (status.state === 'connecting') linkLabel = 'Connecting…';

  return (
    <aside className="card connect-card glide" aria-labelledby="connect-title">
      <div className="card-head">
        <p className="kicker">Step 1</p>
        <h2 className="title-3" id="connect-title">Connect WhatsApp</h2>
        <p className="secondary">Link this studio as a companion device so stickers go out from your own account.</p>
      </div>

      <div className={`status-row state-${status.state}`} aria-live="polite">
        <span className="status-dot" aria-hidden="true" />
        <div>
          <b>{STATE_COPY[status.state] || 'Not connected'}</b>
          <small>{status.message}</small>
        </div>
      </div>

      <div className="qr-box">
        {qr && !connected ? (
          <div className="qr-code glide">
            <QRCodeSVG value={qr} size={184} bgColor="#ffffff" fgColor="#111111" level="M" marginSize={0} title="WhatsApp linking code" />
          </div>
        ) : (
          <div className={`qr-empty ${connected ? 'is-linked' : ''}`}>
            <PhoneIcon />
            <span>{connected ? 'Ready when you are' : 'Your linking code appears here'}</span>
          </div>
        )}
        {qr && !connected && (
          <ol className="qr-steps">
            <li>Open WhatsApp on your phone</li>
            <li>Go to Settings, then Linked devices</li>
            <li>Tap Link a device and scan this code</li>
          </ol>
        )}
      </div>

      {!connected && (
        <Checkbox checked={agreed} onChange={setAgreed}>
          I understand this uses an unofficial linked device connection. I’ll scan the code myself and can unlink it any time.
        </Checkbox>
      )}

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <div className="button-stack">
        {!connected && (
          <Button variant="blue" className="btn-full" onClick={onLink} disabled={!agreed || waiting} busy={waiting}>
            {linkLabel}
          </Button>
        )}
        {(connected || status.savedLogin) && (
          <Button variant={confirmUnlink ? 'red' : 'grey'} className="btn-full" onClick={onUnlink}>
            {confirmUnlink ? 'Tap again to unlink' : 'Unlink WhatsApp'}
          </Button>
        )}
      </div>

      <p className="footnote with-icon">
        <LockIcon />
        Private to this browser. Other visitors can’t see or use your WhatsApp.
      </p>
    </aside>
  );
}
