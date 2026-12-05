import type { MeAnswer } from './me';

/**
 * One session check per page view, shared by the header and every PublicLink (CORE-1326).
 *
 * The blog, changelog and docs share the affitor.com origin with the dashboard. The session
 * cookie (`auth_token`) is HttpOnly, so this code cannot read it. `csrf_token` is readable, but
 * it outlives an expired or rejected session, so its presence alone must not mean "signed in":
 * that is how these pages showed "Dashboard" while the home page showed "Sign in".
 *
 * Rule, the same as the dashboard's public header: signed in only when the session check
 * (probeMe, the dashboard's own `GET /api/users/me?optional=1`) finds a person. Nobody and an
 * unusable answer are both signed out. Without `csrf_token` no request is made.
 */
export type Probe = () => Promise<MeAnswer>;

const CSRF_COOKIE = /(?:^|;\s*)csrf_token=/;
let shared: { view: string; answer: Promise<boolean> } | null = null;

/**
 * `view` is the page the caller renders (its pathname): callers on the same page share one read,
 * and a client-side navigation to another page reads again, so a transient failure or a sign-out
 * in another tab is not carried from page to page (p640 r1 N1).
 */
export function checkSession(cookie: string, probe: Probe, view: string): Promise<boolean> {
  if (!CSRF_COOKIE.test(cookie)) return Promise.resolve(false);
  if (shared?.view !== view) shared = { view, answer: probe().then((answer) => answer.kind === 'person', () => false) };
  return shared.answer;
}

/** Tests only: forget the shared answer. */
export function resetSessionCheck(): void {
  shared = null;
}
