/**
 * Who is signed in on affitor.com, for the account menu and the feedback popup. The pages share the affitor.com origin
 * with the dashboard, so the person is read from the same `GET /api/users/me?optional=1` probe the dashboard uses (the
 * session itself, never cookie presence), and the side from the same session context.
 */

export type Me = {
  id?: number | string | null;
  email?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  avatar_url?: string | null;
  affiliateRole?: string | null;
  affiliate_role?: string | null;
  advertiser?: object | null;
  partner?: object | null;
} | null;
export type Side = 'brand' | 'partner' | null;

const CONTEXT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const hasObject = (v: unknown) => !!v && typeof v === 'object' && Object.keys(v as object).length > 0;
const roleOf = (me: Me) => (me?.affiliateRole || me?.affiliate_role || '').toLowerCase();
export const isPartner = (me: Me) => hasObject(me?.partner) || ['affiliate_partner', 'both'].includes(roleOf(me));
const isBrand = (me: Me) => hasObject(me?.advertiser) || ['advertiser', 'both'].includes(roleOf(me));

/** The dashboard's id normalisation for session contexts: a positive safe integer, as a string. */
function contextUserId(value: unknown): string | null {
  const id = typeof value === 'number' ? value : typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? String(id) : null;
}

function storedContext(key: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null; // unreadable context: ignore it
  }
}

const fresh = (row: Record<string, unknown> | null) =>
  !!row && typeof row.lastAccessed === 'number' && Number.isFinite(row.lastAccessed) && Date.now() - row.lastAccessed < CONTEXT_MAX_AGE_MS;

/**
 * The side used last, by the dashboard's own rule (getMostRecentSessionContext): a brand context counts only when it
 * belongs to this signed-in person (owner id, role, a /brand path); a partner context as the dashboard keeps it. With
 * neither, the one side the account has.
 */
export function sideOf(me: Me): Side {
  const owner = contextUserId(me?.id);
  const brandRow = storedContext('advertiser_session_context');
  const brand = owner && fresh(brandRow) && brandRow!.role === 'advertiser' && contextUserId(brandRow!.userId) === owner
    && typeof brandRow!.path === 'string' && /^\/brand/.test(brandRow!.path) ? (brandRow!.lastAccessed as number) : null;
  const partnerRow = storedContext('partner_session_context');
  const partner = fresh(partnerRow) ? (partnerRow!.lastAccessed as number) : null;
  if (brand !== null || partner !== null) return partner !== null && (brand === null || partner > brand) ? 'partner' : 'brand';
  const isB = isBrand(me), isP = isPartner(me);
  return isB === isP ? null : isB ? 'brand' : 'partner';
}

/**
 * What the server says about the session: a person, nobody (200 null, 401 or 403), or no usable answer (a 5xx, a network
 * error, a body that is not JSON). The last is not "signed out": the person may be signed in and the check failed.
 * Rejects only on abort.
 */
export type MeAnswer = { kind: 'person'; me: NonNullable<Me> } | { kind: 'anonymous' } | { kind: 'unavailable' };

const isAbort = (e: unknown) => (e as Error)?.name === 'AbortError';

export async function probeMe(signal?: AbortSignal): Promise<MeAnswer> {
  // Standalone documentation previews have no dashboard session endpoint.
  if (typeof location !== 'undefined' && location.hostname.endsWith('.vercel.app')) return { kind: 'anonymous' };
  let r: Response;
  let body: unknown;
  try {
    r = await fetch('/api/users/me?optional=1', { credentials: 'same-origin', cache: 'no-store', signal, headers: { Accept: 'application/json' } });
    if (r.status === 401 || r.status === 403) return { kind: 'anonymous' };
    if (!r.ok) return { kind: 'unavailable' };
    body = await r.json();
  } catch (e) {
    if (isAbort(e)) throw e;
    return { kind: 'unavailable' };
  }
  if (body === null) return { kind: 'anonymous' };
  return body && typeof body === 'object' && !Array.isArray(body) ? { kind: 'person', me: body as NonNullable<Me> } : { kind: 'unavailable' };
}

/** The account menu's read: the person, or null when there is none to show (nobody, or no usable answer). */
export async function fetchMe(signal?: AbortSignal): Promise<Me> {
  const answer = await probeMe(signal);
  return answer.kind === 'person' ? answer.me : null;
}
