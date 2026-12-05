import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import Login from './components/Login.jsx';
import Studio from './components/Studio.jsx';

export default function App() {
  const [session, setSession] = useState(null);

  const refresh = useCallback(() => {
    return api
      .session()
      .then(setSession)
      .catch(() => setSession({ authRequired: false, authenticated: true, offline: true }));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!session) return <main className="page page-loading" aria-busy="true" />;
  if (session.authRequired && !session.authenticated) return <Login onSignedIn={refresh} />;
  return <Studio canSignOut={session.authRequired} onSignedOut={refresh} />;
}
