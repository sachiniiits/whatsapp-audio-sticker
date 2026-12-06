import { Analytics } from '@vercel/analytics/react';
import Studio from './components/Studio.jsx';

export default function App() {
  return (
    <>
      <Studio />
      <Analytics />
    </>
  );
}
