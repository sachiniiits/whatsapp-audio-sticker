import { useCallback, useEffect, useState } from 'react';
import { track } from './analytics.js';
import { convertToSoundSticker } from './media/convert.js';
import { normalizePhone } from './validation.js';

// Baileys is large (~1.5 MB gzipped), so it loads after the page has painted.
let modules = null;
const loadWhatsApp = () => {
  modules ??= Promise.all([import('./wa/client.js'), import('./wa/send.js')]).then(([c, s]) => ({
    whatsapp: c.whatsapp,
    sendSoundSticker: s.sendSoundSticker,
  }));
  return modules;
};
let restored = false;
const LOADING_STATUS = { state: 'disconnected', message: 'WhatsApp is not linked.', savedLogin: false };

/** Live WhatsApp state for this tab, plus the on-device "make and send" pipeline. */
export function useWhatsApp() {
  const [client, setClient] = useState(null);
  const [, force] = useState(0);

  useEffect(() => {
    let off = () => {};
    let cancelled = false;
    loadWhatsApp().then(({ whatsapp }) => {
      if (cancelled) return;
      const onChange = () => force((n) => n + 1);
      whatsapp.addEventListener('change', onChange);
      off = () => whatsapp.removeEventListener('change', onChange);
      setClient(whatsapp);
      if (!restored) {
        restored = true;
        whatsapp.restore();
      }
    });
    return () => {
      cancelled = true;
      off();
    };
  }, []);

  /** link() for a QR code, link('919876543210') for a pairing code. */
  const link = useCallback(async (pairingNumber) => (await loadWhatsApp()).whatsapp.connect({ pairingNumber }), []);
  const unlink = useCallback(async () => (await loadWhatsApp()).whatsapp.logout(), []);

  /** Convert on this device (with the editor's trim/crop/sound choices) and send. */
  const send = useCallback(async (file, phone, edit, onProgress) => {
    let message = 'Working…';
    const report = (progress, text) => {
      if (text) message = text;
      onProgress({ progress: Math.max(0, Math.min(100, Math.round(progress))), message });
    };
    const { whatsapp, sendSoundSticker } = await loadWhatsApp();
    const digits = normalizePhone(phone);
    if (!digits) throw new Error('Enter the number with its country code, e.g. 91 98765 43210.');
    if (!whatsapp.connected) throw new Error('Connect WhatsApp first.');

    const media = await convertToSoundSticker(file, { edit, onProgress: (p, text) => report(p * 0.75, text) });
    report(77, 'Finding that number on WhatsApp…');
    const jid = await whatsapp.resolveJid(digits);
    if (!jid) throw new Error(`${digits} doesn't seem to be on WhatsApp. Check the country code.`);
    const steps = { upload: 82, audio: 90, send: 96 };
    await sendSoundSticker(whatsapp.sock, jid, {
      webp: media.webp,
      audio: media.audio,
      seconds: media.seconds,
      waveform: media.waveform,
      onProgress: (stage, text) => report(steps[stage] ?? 90, text),
    });
    report(100, 'Sent!');
    track('Sticker sent', { sound: media.hasAudio ? media.audioChoice : 'none', framing: edit?.crop ? 'fill' : 'fit' });
    if (!media.hasAudio) {
      return media.audioChoice === 'none'
        ? 'Sticker sent! It’s silent, as you chose.'
        : 'Sticker sent, but without sound: the video had no audio. Try Upload audio to add some.';
    }
    return 'Sticker sent! Open the chat on your phone and tap it to play the sound.';
  }, []);

  return {
    status: client ? client.status : LOADING_STATUS,
    qr: client ? client.qr : '',
    pairingCode: client ? client.pairingCode : '',
    link,
    unlink,
    send,
  };
}
