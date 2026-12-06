// Share the site from anywhere: the native share sheet where there is one (phones, some
// desktops), otherwise copy the link. Returns 'shared' | 'copied' | 'cancelled' | 'failed'.
import { track } from './analytics.js';

export const SHARE_DATA = {
  title: 'WhatsApp Audio Stickers',
  text: 'Make WhatsApp stickers with sound, right in your browser.',
};

export async function shareSite(from) {
  const url = `${window.location.origin}/`;
  // One message with the link on its own line. Passing `url` separately makes Android join it
  // to the text with a space, so the link is put inside the text instead.
  const message = `${SHARE_DATA.text}\n${url}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: SHARE_DATA.title, text: message });
      track('Shared', { via: 'share sheet', from });
      return 'shared';
    }
    await navigator.clipboard.writeText(message);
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
