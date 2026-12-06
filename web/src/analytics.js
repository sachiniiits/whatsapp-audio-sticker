// Anonymous usage counts via Vercel Web Analytics (no cookies). Page views and referrers work on
// every plan; these custom events are recorded on Pro/Enterprise and ignored on Hobby.
// Never pass personal data here (no phone numbers, file names or message content), and keep
// each event to at most 2 properties (the Pro limit).
import { track as vercelTrack } from '@vercel/analytics';

export function track(event, props) {
  try {
    vercelTrack(event, props);
  } catch {
    /* analytics must never break the app */
  }
}
