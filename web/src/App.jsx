import { Analytics } from '@vercel/analytics/react';
import { lazy, Suspense } from 'react';
import Studio from './components/Studio.jsx';

// Hidden page for bug reports: /?diagnostics. Loaded only when asked for.
const Diagnostics = lazy(() => import('./components/Diagnostics.jsx'));
const showDiagnostics = new URLSearchParams(window.location.search).has('diagnostics');

export default function App() {
  return (
    <>
      {showDiagnostics ? (
        <Suspense fallback={null}>
          <Diagnostics />
        </Suspense>
      ) : (
        <Studio />
      )}
      <Analytics />
    </>
  );
}
