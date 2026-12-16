// CORE-1326: the blog, changelog and docs headers say "signed in" only when the session check finds a person.
// Run: node --test --experimental-strip-types tests/session-check.test.ts (no dependencies)
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { probeMe } from '../src/lib/me.ts';
import { checkSession, resetSessionCheck } from '../src/lib/session-check.ts';

const LEFTOVER = 'theme=light; csrf_token=abc123';   // what the browser still holds after the session expired
const realFetch = globalThis.fetch;
let calls: string[] = [];

function answer(status: number, body: string) {
  globalThis.fetch = (async (url: string) => {
    calls.push(String(url));
    return new Response(body, { status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
}

beforeEach(() => { resetSessionCheck(); calls = []; });
afterEach(() => { globalThis.fetch = realFetch; });

const signedIn = (view = '/blog') => checkSession(LEFTOVER, () => probeMe(), view);

test('expired or rejected session: the session read answers 200 null (seen on prod 05/12), signed out', async () => {
  answer(200, 'null');
  assert.equal(await signedIn(), false);
  assert.deepEqual(calls, ['/api/users/me?optional=1']);
});

test('the session read answers 401: signed out', async () => {
  answer(401, '{"error":"Authentication required"}');
  assert.equal(await signedIn(), false);
});

test('the session read fails (500 or network): signed out, never "Dashboard" on a guess', async () => {
  answer(500, 'oops');
  assert.equal(await signedIn(), false);
  resetSessionCheck();
  globalThis.fetch = (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;
  assert.equal(await signedIn(), false);
});

test('a verified session is signed in', async () => {
  answer(200, '{"id":7,"email":"x@example.com"}');
  assert.equal(await signedIn(), true);
});

test('no csrf_token: signed out with no request', async () => {
  answer(200, '{"id":7}');
  assert.equal(await checkSession('theme=light; xcsrf_token=1', () => probeMe(), '/blog'), false);
  assert.equal(calls.length, 0);
});

test('one request per page view however many headers and links ask', async () => {
  answer(200, '{"id":7}');
  const answers = await Promise.all(Array.from({ length: 12 }, () => signedIn()));
  assert.deepEqual(new Set(answers), new Set([true]));
  assert.equal(calls.length, 1);
});

test('a probe that rejects (probeMe rejects only on abort) is signed out, not an unhandled error', async () => {
  const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
  assert.equal(await checkSession(LEFTOVER, () => Promise.reject(abort), '/blog'), false);
});

test('a client-side navigation reads again: a transient failure or a sign-out is not carried to the next page', async () => {
  answer(500, 'oops');
  assert.equal(await signedIn('/blog'), false);
  answer(200, '{"id":7}');
  assert.equal(await signedIn('/blog'), false);              // same page view: the one shared answer
  assert.equal(await signedIn('/changelog'), true);          // next page: a fresh read
  answer(200, 'null');                                       // signed out in another tab
  assert.equal(await signedIn('/docs'), false);
  assert.equal(calls.length, 3);
});
