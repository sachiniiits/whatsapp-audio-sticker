// Share the site from anywhere: the native share sheet where there is one (phones, some
// desktops), otherwise copy the link. Returns 'shared' | 'copied' | 'cancelled' | 'failed'.
import { track } from './analytics.js';

export const SHARE_DATA = {
  title: 'WhatsApp Audio Stickers',
  text: 'Make WhatsApp stickers with sound, right in your browser.',
};

export async function shareSite(from) {
  const data = { ...SHARE_DATA, url: `${window.location.origin}/` };
  try {
    if (navigator.share) {
      await navigator.share(data);
      track('Shared', { via: 'share sheet', from });
      return 'shared';
    }
    await navigator.clipboard.writeText(`${data.text} ${data.url}`);
    track('Shared', { via: 'copied link', from });
    return 'copied';
  } catch (err) {
    return err?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

// Tiny app-wide toast: showToast('text') from anywhere; <Toaster /> renders it.
export function showToast(text) {
  window.dispatchEvent(new CustomEvent('ss-toast', { detail: text }));
}

export const SHARE_MESSAGES = {
  shared: 'Thanks for sharing!',
  copied: 'Link copied. Paste it to a friend.',
  failed: 'Couldn’t share from here. Copy the address from the address bar instead.',
};
