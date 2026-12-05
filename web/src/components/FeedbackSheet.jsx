import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Button, CheckIcon, CloseIcon, Segmented } from '../ui.jsx';

const RESULTS = [
  { value: 'sound', label: 'It played with sound' },
  { value: 'no-sound', label: 'It arrived without sound' },
  { value: 'not-received', label: 'It didn’t arrive' },
];
const DEVICES = [
  { value: 'android', label: 'Android' },
  { value: 'iphone', label: 'iPhone' },
  { value: 'web', label: 'Web or desktop' },
];
const TIPS = {
  'no-sound:iphone': 'WhatsApp on iPhone doesn’t play sticker sound yet. Open the same sticker on an up to date Android phone.',
  'no-sound:web': 'WhatsApp Web and Desktop don’t play sticker sound. Open the chat on your phone and tap the sticker.',
  'no-sound:android': 'Update WhatsApp, then tap the sticker to play its sound.',
  'not-received': 'Check the number has its country code and that your WhatsApp is still connected.',
};

export default function FeedbackSheet({ sendId, onClose }) {
  const [result, setResult] = useState('');
  const [device, setDevice] = useState('');
  const [phase, setPhase] = useState('asking');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit() {
    setPhase('sending');
    await api.feedback(sendId, result, device || 'unknown').catch(() => {});
    setPhase('thanks');
    setTimeout(onClose, result === 'sound' ? 1600 : 6000);
  }

  const tip = TIPS[`${result}:${device}`] || TIPS[result];

  return (
    <div className="sheet-backdrop" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet glide" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <button type="button" className="sheet-close" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
        {phase === 'thanks' ? (
          <div className="sheet-body">
            <h2 className="title-3" id="sheet-title">Thanks for telling us</h2>
            {result !== 'sound' && tip && <p className="secondary">{tip}</p>}
          </div>
        ) : (
          <div className="sheet-body">
            <h2 className="title-3" id="sheet-title">Did your sticker work?</h2>
            <p className="secondary">Open it in WhatsApp and let us know. It helps us improve.</p>
            <div className="list" role="radiogroup" aria-label="Result">
              {RESULTS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  role="radio"
                  aria-checked={result === r.value}
                  className={`list-row ${result === r.value ? 'on' : ''}`}
                  onClick={() => setResult(r.value)}
                >
                  <span>{r.label}</span>
                  {result === r.value && <CheckIcon />}
                </button>
              ))}
            </div>
            <p className="field-label">Where did you open it?</p>
            <Segmented options={DEVICES} value={device} onChange={setDevice} label="Device" />
            <div className="sheet-actions">
              <Button variant="grey" onClick={onClose}>
                Skip
              </Button>
              <Button variant="blue" onClick={submit} disabled={!result || phase === 'sending'} busy={phase === 'sending'}>
                Send feedback
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
