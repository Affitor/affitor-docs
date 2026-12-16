import { SITE_URL } from './site';

export type FeedbackDraft = { topic: string; message: string; mood: string | null };
export const MAX = 2000;
const KEY = 'affitor.docs.feedback';
const TTL = 15 * 60 * 1000;
const DOCS_PATH = /^\/docs(?:\/[a-z0-9-]+)*$/;

// Only a deliberate sign-in leaves a short-lived draft in this tab. Never put its contents in a URL.
export function saveFeedbackDraft(draft: FeedbackDraft): boolean {
  const { origin, pathname } = window.location;
  if (origin !== SITE_URL || !DOCS_PATH.test(pathname)) return false;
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
    if (raw === null) return;
    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      sessionStorage.removeItem(KEY);
      return;
    }
    const { topic, message, mood, path, expires } = saved ?? {};
    const now = Date.now();
    const valid = Number.isFinite(expires) && expires > now && expires <= now + TTL
      && typeof path === 'string' && DOCS_PATH.test(path)
      && ['idea', 'bug', 'question', 'other'].includes(topic)
      && typeof message === 'string' && message.trim().length > 0 && message.length <= MAX
      && (mood === null || ['love', 'good', 'meh', 'bad'].includes(mood));
    if (valid && path !== window.location.pathname) return;
    sessionStorage.removeItem(KEY);
    if (valid) return { topic, message, mood };
  } catch {
    return;
  }
}
