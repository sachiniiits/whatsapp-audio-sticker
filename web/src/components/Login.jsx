import { useState } from 'react';
import { api } from '../api.js';
import ThemeToggle from '../theme.jsx';
import { Button, Field, Notice, WaveIcon } from '../ui.jsx';

export default function Login({ onSignedIn }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.login(password);
      await onSignedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page page-center">
      <ThemeToggle className="theme-toggle-corner" />
      <form className="card login-card glide" onSubmit={submit}>
        <span className="app-mark large">
          <WaveIcon />
        </span>
        <h1 className="title-2">Private studio</h1>
        <p className="secondary">Enter the studio password to continue.</p>
        <Field
          label="Password"
          value={password}
          onChange={setPassword}
          hint="The password the studio owner gave you."
          valid={false}
          inputProps={{ type: 'password', autoComplete: 'current-password', autoFocus: true, required: true }}
        />
        <Notice notice={error && { type: 'error', text: error }} />
        <Button type="submit" variant="blue" className="btn-full" disabled={!password || busy} busy={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </main>
  );
}
