import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from './api.js';

const INITIAL_STATUS = { state: 'disconnected', message: 'WhatsApp is not linked.', savedLogin: false };

/** Live WhatsApp status, QR code and job progress for this browser's session. */
export function useStudio({ onUnauthorized }) {
  const [status, setStatus] = useState(INITIAL_STATUS);
  const [qr, setQr] = useState('');
  const [progress, setProgress] = useState(null);
  const [visits, setVisits] = useState(null);
  const [online, setOnline] = useState(true);
  const unauthorized = useRef(onUnauthorized);
  unauthorized.current = onUnauthorized;

  useEffect(() => {
    const socket = io({ transports: ['polling', 'websocket'], withCredentials: true });
    socket.on('whatsapp:status', (s) => {
      setStatus((prev) => ({ ...s, savedLogin: s.savedLogin || prev.savedLogin || s.state === 'connected' }));
      if (s.state === 'connected') setQr('');
    });
    socket.on('whatsapp:qr', setQr);
    socket.on('job:progress', setProgress);
    socket.on('connect', () => setOnline(true));
    socket.on('disconnect', () => setOnline(false));
    socket.on('connect_error', async (err) => {
      setOnline(false);
      if (err.message === 'unauthorized') unauthorized.current?.();
      if (err.message === 'no-session') {
        // The cookie is set by any /api call; get one and retry.
        await api.session().catch(() => {});
        socket.connect();
      }
    });

    api.status().then(setStatus).catch((e) => e.status === 401 && unauthorized.current?.());
    if (sessionStorage.getItem('ss-visit') !== 'yes') {
      sessionStorage.setItem('ss-visit', 'yes');
      api.visit().then((r) => setVisits(r.visits)).catch(() => {});
    }
    return () => socket.disconnect();
  }, []);

  const handleError = useCallback((err) => {
    if (err.status === 401) unauthorized.current?.();
    throw err;
  }, []);

  const link = useCallback(() => api.link().then(setStatus).catch(handleError), [handleError]);
  const unlink = useCallback(
    () =>
      api
        .unlink()
        .then((s) => {
          setStatus({ ...s, savedLogin: false });
          setQr('');
        })
        .catch(handleError),
    [handleError],
  );

  return { status, qr, progress, setProgress, visits, online, link, unlink, handleError };
}
