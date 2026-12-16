// Run against the built app via check-docs-host-http.mjs or directly:
// node scripts/check-docs-redirects.mjs https://your-preview.example.com
// Use --check to validate the public contract without starting a server.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const redirects = JSON.parse(read('../src/config/docs-redirects.json'));
const errors = JSON.parse(read('./error-codes.json'));
const errorPage = '/docs/api/errors';
const legacyErrors = '/docs/api-reference/errors';
const twin = (page) => page === '/docs' ? '/docs/index.md' : `${page}.md`;

// Each cell is a path, fragment or space-separated list of fragments.
// Reject quoting and separators inside values rather than parsing ambiguous URLs.
const [header, ...rows] = read('./redirects.csv').trim().split(/\r?\n/);
assert.equal(header, 'source,destination,fragment,markdown_source,markdown_destination,anchors');
const routes = rows.map((row) => {
  const fields = row.split(',');
  assert.equal(fields.length, 6, row);
  const [source, destination, fragment, oldTwin, newTwin, anchors] = fields;
  for (const url of [source, destination]) assert.match(url, /^\/docs(?:\/[a-z0-9-]+)*$/);
  assert.equal(oldTwin, twin(source));
  assert.equal(newTwin, twin(destination));
  const ids = [fragment, ...anchors.split(' ')].filter(Boolean);
  for (const hash of ids) assert.match(hash, /^#[A-Za-z0-9_-]+$/);
  if (source === destination) assert.equal(fragment, '');
  assert.ok(!Object.hasOwn(redirects, destination), `Redirect chain at ${destination}`);
  return { source, destination, fragment, oldTwin, newTwin, ids };
});
const moves = routes.filter((row) => row.source !== row.destination);
assert.equal(new Set(routes.map((row) => row.source)).size, routes.length, 'Duplicate legacy URL');
assert.ok(routes.length >= 70 && moves.length >= 56, 'Missing legacy routes');
assert.deepEqual(redirects, Object.fromEntries(moves.map((row) => [row.source, row.destination + row.fragment])));
assert.equal(redirects['/docs/mcp'], '/docs/ai/mcp');
assert.equal(redirects[legacyErrors], errorPage, 'The browser must be able to carry its original error fragment');

// Public API and CLI fixtures. A null status means the CLI itself reported the error.
// An upstream job can also pass freshly extracted {code, docs_url} or {code, doc_url}
// objects. Never fetch arbitrary origins or forward untrusted payloads to the site.
const codes = new Map(errors.map((entry) => [entry.code, entry]));
assert.equal(codes.size, errors.length, 'Duplicate error code');
assert.ok(errors.filter(({ http }) => http === null).length >= 9, 'Missing CLI cases');
assert.ok(errors.filter(({ http }) => Number.isInteger(http)).length >= 19, 'Missing HTTP cases');
for (const code of ['api_key_rotation_required', 'invalid_request']) {
  assert.ok(codes.get(code)?.urls.includes(`${legacyErrors}#${code}`), `Missing legacy link for ${code}`);
}
for (const { code, urls } of errors) {
  assert.match(code, /^[A-Za-z0-9_]+$/);
  assert.ok(urls.includes(`${errorPage}#${code}`), `Missing canonical link for ${code}`);
  for (const url of urls) {
    assert.ok(url === `${errorPage}#${code}` || url === `${legacyErrors}#${code}`, `Bad link for ${code}`);
  }
}
if (process.env.ERROR_LINKS_FILE) {
  const extra = JSON.parse(readFileSync(process.env.ERROR_LINKS_FILE, 'utf8'));
  assert.ok(Array.isArray(extra) && extra.length, 'Missing upstream API/CLI error links');
  for (const [index, entry] of extra.entries()) {
    const links = [entry.doc_url, entry.docs_url].filter((link) => typeof link === 'string');
    const allowed = codes.get(entry.code)?.urls;
    const valid = links.length && links.every((link) => allowed?.some((path) =>
      link === path || link === `https://affitor.com${path}`));
    assert.ok(valid, `Upstream error case ${index + 1} has no matching public link`);
  }
}

const query = '?ref=guide&tag=first&tag=second&from=a%2Fb';
const idsOf = (html) => [...html.matchAll(/\sid=["']([^"']+)["']/g)].map((match) => match[1]);

export async function checkRedirects(origin) {
  const base = new URL(origin).origin;
  const cache = new Map();
  async function visit(path, target, type) {
    const url = base + path + query;
    if (cache.has(url)) return cache.get(url);
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
    if (path !== target) {
      assert.equal(response.status, 308, url);
      const location = response.headers.get('location');
      assert.ok(location, `${url} has no Location`);
      const actual = new URL(location, url);
      const expected = new URL(target, base);
      expected.search = query;
      assert.equal(actual.href, expected.href, `${url} redirect (origin, path, query and hash)`);
      await response.body?.cancel();
      // The next response must be the page itself. Do not follow a second redirect.
      const page = await visit(expected.pathname, expected.pathname, type);
      cache.set(url, page);
      return page;
    }
    assert.equal(response.status, 200, url);
    assert.ok(response.headers.get('content-type')?.startsWith(type), `${url} should be ${type}`);
    const body = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    assert.ok(body.trim().length, `${url} returned an empty response`);
    if (type === 'text/html') assert.match(body, /<html[\s>]/, url);
    cache.set(url, body);
    return body;
  }
  const anchors = new Set();
  for (const { source, destination, fragment, oldTwin, newTwin, ids } of routes) {
    const html = await visit(source, destination + fragment, 'text/html');
    await visit(oldTwin, newTwin, 'text/markdown');
    const found = idsOf(html);
    for (const hash of ids) {
      assert.equal(found.filter((id) => id === hash.slice(1)).length, 1, `${source} → ${destination}${hash}`);
      anchors.add(destination + hash);
    }
  }
  const index = await visit('/docs/index.md', '/docs/index.md', 'text/markdown');
  assert.equal(await visit('/docs.md', '/docs.md', 'text/markdown'), index, 'Markdown index alias');
  // URL fragments never reach the server. Above, the old error path must have no
  // replacement fragment. Here, verify that each original fragment selects its row.
  const html = await visit(errorPage, errorPage, 'text/html');
  const tableRows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? [];
  const ids = idsOf(html);
  for (const { code, http } of errors) {
    assert.equal(ids.filter((id) => id === code).length, 1, `Missing or duplicate #${code}`);
    const row = tableRows.find((item) => idsOf(item).includes(code));
    assert.ok(row, `#${code} must point to a table row`);
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)]
      .map((match) => match[1].replace(/<[^>]+>/g, '').trim());
    assert.equal(cells[0], code, `Wrong row for #${code}`);
    assert.equal(cells[1], http === null ? 'CLI only' : String(http), `Wrong status for #${code}`);
    assert.ok(cells[2] && cells[3], `#${code} needs an explanation and next step`);
  }
  console.log(`PASS ${routes.length} old pages and twins, ${moves.length} moves, ${anchors.size} section links, ${errors.length} API/CLI codes`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === '--check') {
    console.log(`PASS ${routes.length} migration rows, ${moves.length} redirects, ${errors.length} public error cases`);
  } else {
    assert.ok(process.argv[2], 'Pass a preview origin or --check');
    await checkRedirects(process.argv[2]);
  }
}
