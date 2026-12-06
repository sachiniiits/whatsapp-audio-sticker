import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState } from 'react';
import { track } from '../analytics.js';
import { detectCountry, rememberCountry, resolvePhone } from '../countries.js';
import { AutoHeight, Button, CheckIcon, Checkbox, LockIcon, Notice, PhoneIcon, Segmented } from '../ui.jsx';
import PhoneField from './PhoneField.jsx';

const STATE_COPY = {
  connected: 'Connected',
  connecting: 'Connecting',
  qr: 'Waiting for your phone',
  pairing: 'Waiting for your phone',
  error: 'Needs attention',
  disconnected: 'Not connected',
};

// Desktop: QR code first and selected. Phone layout: phone number first and selected, since
// you can't scan a QR shown on the same phone. Same breakpoint as the phone layout in CSS.
const QR = { value: 'qr', label: 'QR code' };
const PHONE = { value: 'phone', label: 'Phone number' };
const PHONE_LAYOUT = '(max-width: 640px)';

function useIsPhoneLayout() {
  const [matches, setMatches] = useState(() => window.matchMedia?.(PHONE_LAYOUT).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE_LAYOUT);
    if (!mq) return undefined;
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return matches;
}

function PairingCode({ code }) {
  const [copied, setCopied] = useState(false);
  const pretty = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the code is still on screen */
    }
  }

  return (
    <div className="pairing glide">
      <p className="pairing-label">Your link code</p>
      <p className="pairing-code" aria-label={`Link code ${code.split('').join(' ')}`}>
        {pretty}
      </p>
      <button type="button" className="text-button pairing-copy" onClick={copy}>
        {copied ? <CheckIcon /> : null}
        {copied ? 'Copied' : 'Copy code'}
      </button>
      <ol className="qr-steps">
        <li>Open WhatsApp, then Settings, then Linked devices</li>
        <li>Tap Link a device, then Link with phone number instead</li>
        <li>Enter this code</li>
      </ol>
    </div>
  );
}

export default function ConnectCard({ studio }) {
  const { status, qr, pairingCode, link, unlink } = studio;
  const isPhone = useIsPhoneLayout();
  const methods = isPhone ? [PHONE, QR] : [QR, PHONE];
  const [chosenMethod, setMethod] = useState(null); // null = follow the layout's default
  const method = chosenMethod ?? methods[0].value;
  const [country, setCountry] = useState(detectCountry);
  const [ownNumber, setOwnNumber] = useState('');
  const [agreed, setAgreed] = useState(status.savedLogin);
  const [notice, setNotice] = useState(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const connected = status.state === 'connected';
  const waiting = ['connecting', 'qr', 'pairing'].includes(status.state);
  const ownCheck = resolvePhone(country, ownNumber);
  const reconnecting = status.savedLogin && !connected;

  useEffect(() => {
    if (!confirmUnlink) return undefined;
    const t = setTimeout(() => setConfirmUnlink(false), 4000);
    return () => clearTimeout(t);
  }, [confirmUnlink]);

  // Count a successful link once, with the method used (no personal data).
  const linkingWith = useRef(null);
  useEffect(() => {
    if (connected && linkingWith.current) {
      track('WhatsApp linked', { method: linkingWith.current });
      linkingWith.current = null;
    }
  }, [connected]);

  async function onLink() {
    setNotice(null);
    if (!reconnecting) linkingWith.current = method;
    try {
      await link(!reconnecting && method === 'phone' ? ownCheck.digits : undefined);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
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
    } catch {
      setNotice({ type: 'error', text: 'Couldn’t unlink. Try again.' });
    }
  }

  const usePhone = method === 'phone' && !reconnecting;
  let linkLabel = reconnecting ? 'Reconnect WhatsApp' : usePhone ? 'Get link code' : 'Show QR code';
  if (status.state === 'qr' || status.state === 'pairing') linkLabel = 'Waiting for your phone…';
  if (status.state === 'connecting') linkLabel = 'Connecting…';
  const canLink = agreed && !waiting && (!usePhone || ownCheck.valid);

  return (
    <aside className={`card connect-card glide ${connected ? 'is-connected' : ''}`} aria-labelledby="connect-title">
      <AutoHeight className="card-stack">
      <div className="card-head">
        <p className="kicker">Step 1</p>
        <h2 className="title-3" id="connect-title">Connect WhatsApp</h2>
        {!connected && <p className="secondary">Link this browser as a companion device so stickers go out from your own account.</p>}
      </div>

      <div className={`status-row state-${status.state}`} aria-live="polite">
        <span className="status-dot" aria-hidden="true" />
        <div key={`${status.state}:${status.message}`} className="swap-in">
          <b>{STATE_COPY[status.state] || 'Not connected'}</b>
          <small>{status.message}</small>
        </div>
      </div>

      {!connected && !reconnecting && !waiting && (
        <Segmented options={methods} value={method} onChange={setMethod} label="How to link" />
      )}

      {!connected && usePhone && (
        <div key={pairingCode ? 'code' : 'number'} className="swap-in">
          {pairingCode ? (
            <PairingCode code={pairingCode} />
          ) : (
            <PhoneField
              label="Your WhatsApp number"
              country={country}
              onCountryChange={(c) => {
                setCountry(c);
                rememberCountry(c);
              }}
              value={ownNumber}
              onChange={setOwnNumber}
              check={ownCheck}
              validText={(digits) => `WhatsApp on +${digits} will ask for the code.`}
            />
          )}
        </div>
      )}

      {!usePhone && (
        <div className="qr-box swap-in" key="qr">
          {qr && !connected ? (
            <div className="qr-code glide">
              <QRCodeSVG value={qr} size={184} bgColor="#ffffff" fgColor="#111111" level="M" marginSize={0} title="WhatsApp linking code" />
            </div>
          ) : (
            <div className={`qr-empty ${connected ? 'is-linked' : ''}`}>
              <PhoneIcon />
              <span>{connected ? 'Ready when you are' : 'Your QR code appears here'}</span>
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
      )}

      {!connected && (
        <Checkbox checked={agreed} onChange={setAgreed}>
          I understand this uses an unofficial linked device connection. I’ll link it myself and can unlink it any time.
        </Checkbox>
      )}

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <div className="button-stack">
        {!connected && (
          <Button variant="blue" className="btn-full" onClick={onLink} disabled={!canLink} busy={waiting}>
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
        Your login is saved only in this browser, on this device.
      </p>
      </AutoHeight>
    </aside>
  );
}
