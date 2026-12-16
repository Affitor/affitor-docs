'use client';

import { useEffect, useState } from 'react';
import { SITE_URL } from '@/lib/site';
import { probeMe } from '@/lib/me';
import { checkSession } from '@/lib/session-check';

/**
 * Signed-in check for the blog, changelog and docs headers, which share the affitor.com
 * origin with the dashboard. Signed in only when the dashboard's session check passes
 * (session-check.ts, CORE-1326); a leftover `csrf_token` with an expired or rejected session
 * is signed out, as on the home page. The check runs once per page view, however many
 * headers and links ask.
 *
 * Returns the "Go to Dashboard" href when signed in, else null. null on the server and
 * first render, so hydration matches the logged-out header.
 */
const ROLE_CONTEXTS = [
  { key: 'advertiser_session_context', path: '/brand' },
  { key: 'partner_session_context', path: '/partner' },
];
const CONTEXT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

// Same choice as the dashboard's useLandingCTA: the role used last, else the role picker.
function dashboardPath(): string {
  let best = { path: '/select-role', at: 0 };
  for (const { key, path } of ROLE_CONTEXTS) {
    try {
      const at = Number(JSON.parse(localStorage.getItem(key) ?? 'null')?.lastAccessed);
      if (at > best.at && Date.now() - at < CONTEXT_MAX_AGE_MS) best = { path, at };
    } catch {
      // unreadable context: ignore it
    }
  }
  return best.path;
}

export function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let live = true;
    checkSession(document.cookie, () => probeMe(), window.location.pathname).then((ok) => {
      if (live && ok) setSignedIn(true);
    });
    return () => {
      live = false;
    };
  }, []);
  return signedIn;
}

export function useDashboardHref(): string | null {
  return useSignedIn() ? `${SITE_URL}${dashboardPath()}` : null;
}
