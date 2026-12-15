import { SITE_URL } from './site';

export type FeedbackDraft = { topic: string; message: string; mood: string | null };
export const MAX = 2000;
const KEY = 'affitor.docs.feedback';
const TTL = 15 * 60 * 1000;

// Only a deliberate sign-in leaves a short-lived draft in this tab. Never put its contents in a URL.
export function saveFeedbackDraft(draft: FeedbackDraft): boolean {
  const { origin, pathname } = window.location;
  if (origin !== SITE_URL || !/^\/docs(?:\/[a-z0-9-]+)*$/.test(pathname)) return false;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...draft, path: pathname, expires: Date.now() + TTL }));
    return true;
  } catch {
    return false;
  }
}

// Read once, only on the originating page. Restoring a draft never submits it.
export function takeFeedbackDraft(): FeedbackDraft | undefined {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    const now = Date.now();
    const fresh = Number.isFinite(saved?.expires) && saved.expires > now && saved.expires <= now + TTL;
    if (fresh && saved.path !== window.location.pathname) return;
    sessionStorage.removeItem(KEY);
    if (!fresh) return;
    const { topic, message, mood } = saved;
    if (!['idea', 'bug', 'question', 'other'].includes(topic)) return;
    if (typeof message !== 'string' || !message.trim() || message.length > MAX) return;
    if (mood !== null && !['love', 'good', 'meh', 'bad'].includes(mood)) return;
    return { topic, message, mood };
  } catch {
    return;
  }
}
