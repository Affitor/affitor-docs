// End-to-end check of the docs.affitor.com rules through the real Next router (config
// redirects, middleware, rewrites, public files, routes), which the unit check in
// check-docs-host.mjs cannot see. Needs a finished `npm run build`. Starts `next start`
// once per DOCS_HOST_REDIRECT mode on a local port and probes with forced Host headers.
// Run: node scripts/check-docs-host-http.mjs  (CI: .github/workflows/agent-surface.yml)
import { checkRedirects } from './check-docs-redirects.mjs';
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { request } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.CHECK_PORT || 3391);
const DOCS = 'docs.affitor.com';
const PROXY = 'affitor-docs.vercel.app';
const slugs = (dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.mdx')).map((f) => f.slice(0, -4));
// Zone pages proxied by affitor.com: their root-relative URLs must stay inside the zones.
const BLOG_PAGES = ['/blog', ...slugs('content/blog').map((s) => `/blog/${s}`), '/changelog', ...slugs('content/changelog').map((s) => `/changelog/${s}`)];

// Markdown negotiation: request headers and what the response must show.
// md: Accept: text/markdown, twin body (frontmatter) and Vary: Accept.
// html: a browser's Accept gets the real HTML page (text/html, `<html` body), not the twin.
//   Vary is NOT asserted on HTML: Next 16 app-router pages replace any Vary the middleware set
//   (next/dist/build/templates/app-page.js `res.setHeader('Vary', routeModule.getVaryHeader(...))`),
//   so no middleware or next.config header can reach it under `next start`. The two answers are
//   still never mixed: middleware runs before Vercel's cache and the twin is a rewrite, so the cache
//   key differs; downstream the HTML is `public, max-age=0, must-revalidate`.
//   check-docs-host.mjs still pins that the middleware sets Vary: Accept on both answers.
// none: Accept: text/markdown on a page without a twin, Accept not in Vary.
const MD = { accept: 'text/markdown', vary: true, md: true };
const HTML = { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' };
const NO_TWIN = { accept: 'text/markdown', vary: false };
const NO_TWIN_HTML = { accept: HTML.accept, vary: false };
const REDIRECT_MD = { accept: 'text/markdown' };

// [host, path, status, location (null = none), content-type prefix (optional), negotiation (optional)]
const ALWAYS = [
  [DOCS, '/blog/rewardful-alternatives', 301, 'https://affitor.com/blog/rewardful-alternatives'],
  [DOCS, '/docs/blog/rewardful-alternatives', 301, 'https://affitor.com/blog/rewardful-alternatives'],
  [DOCS, '/skill.md', 200, null, 'text/markdown'],
  [DOCS, '/llms.txt', 200, null, 'text/plain'],
  [DOCS, '/llms-full.txt', 200, null, 'text/plain'],
  [DOCS, '/openapi.yaml', 200, null, 'text/yaml'],
  [DOCS, '/index.md', 200, null, 'text/markdown'],
  [DOCS, '/docs.md', 200, null, 'text/markdown'],
  [DOCS, '/docs/api/search?query=click', 200, null, 'application/json'],
  [DOCS, '/openapi.json', 200, null, 'application/json'],
  [DOCS, '/docs/api-reference/errors.md', 200, null, 'text/markdown'],
  [DOCS, '/mcp.md', 200, null, 'text/markdown'],
  [DOCS, '/brand/quickstart.md', 200, null, 'text/markdown'],
  [DOCS, '/advertisers/quickstart.md', 200, null, 'text/markdown'],
  [DOCS, '/docs/advertisers/quickstart.md', 200, null, 'text/markdown'],
  [DOCS, '/advertisers.md', 200, null, 'text/markdown'],
  [DOCS, '/errors.md', 200, null, 'text/markdown'],
  [DOCS, '/changelog.md', 301, 'https://affitor.com/changelog.md'],
  [DOCS, '/changelog', 301, 'https://affitor.com/changelog'],
  [DOCS, '/changelog/invite-partners', 301, 'https://affitor.com/changelog/invite-partners'],
  [DOCS, '/docs/changelog', 301, 'https://affitor.com/changelog'],
  [DOCS, '/blog/rewardful-alternatives.md', 200, null, 'text/markdown'],
  [DOCS, '/affitor-logo.svg', 200, null, 'image/svg+xml'],
  [DOCS, '/favicon.svg', 200, null, 'image/svg+xml'],
  [DOCS, '/images/how-it-works-diagram.png', 200, null, 'image/png'],
  [DOCS, '/changelog/invite-partners/invite-compose.png', 200, null, 'image/png'],
  [DOCS, '/docs/brand/dashboard.png', 200, null, 'image/png'],
  [DOCS, '/robots.txt', 200, null, 'text/plain'],
  [DOCS, '/sitemap.xml', 200, null, 'application/xml'],
  [PROXY, '/', 308, '/docs'],
  // affitor.com/changelog zone (14/10/2026)
  [PROXY, '/changelog', 200, null, 'text/html'],
  [PROXY, '/changelog/invite-partners', 200, null, 'text/html'],
  [PROXY, '/changelog.md', 200, null, 'text/markdown'],
  [PROXY, '/changelog/invite-partners.md', 200, null, 'text/markdown'],
  // The blog index twin (13/11/2026), which affitor.com/blog.md proxies to.
  [PROXY, '/blog.md', 200, null, 'text/markdown'],
  [PROXY, '/changelog/rss.xml', 200, null, 'application/rss+xml'],
  [PROXY, '/changelog.json', 200, null, 'application/json'],
  [PROXY, '/changelog/context.md', 200, null, 'text/markdown'],
  [DOCS, '/changelog.json', 301, 'https://affitor.com/changelog.json'],
  [DOCS, '/changelog/context.md', 301, 'https://affitor.com/changelog/context.md'],
  [DOCS, '/changelog/rss.xml', 301, 'https://affitor.com/changelog/rss.xml'],
  [PROXY, '/changelog/improvements-2026-12-13?ref=feed', 301, '/changelog/program-setup-checks?ref=feed'],
  [PROXY, '/changelog/improvements-2026-12-13.md', 301, '/changelog/program-setup-checks.md'],
  [PROXY, '/changelog/improvements-2026-12-13', 301, '/changelog/program-setup-checks', undefined, REDIRECT_MD],
  [DOCS, '/changelog/improvements-2026-12-13.md', 301, 'https://affitor.com/changelog/program-setup-checks.md'],
  [PROXY, '/changelog/program-setup-checks', 200, null, 'text/html'],
  [PROXY, '/changelog/program-setup-checks.md', 200, null, 'text/markdown'],
  [PROXY, '/changelog/no-such-entry', 404, null],
  [PROXY, '/docs/changelog', 301, 'https://affitor.com/changelog'],
  // The Refer Program terms moved to affitor.com/legal/refer-program (16/10/2026).
  [PROXY, '/docs/partners/refer-program', 301, 'https://affitor.com/legal/refer-program'],
  [PROXY, '/docs/partners/refer-program.md', 301, 'https://affitor.com/legal/refer-program'],
  [DOCS, '/partners/refer-program', 301, 'https://affitor.com/legal/refer-program'],
  [PROXY, '/docs/changelog.md', 301, 'https://affitor.com/changelog.md'],
  [PROXY, '/docs/changelog/invite-partners/invite-compose.png', 200, null, 'image/png'],
  [PROXY, '/docs', 200, null, 'text/html'],
  [PROXY, '/docs/brand/quickstart', 200, null, 'text/html'],
  [PROXY, '/docs/brand/quickstart.md', 200, null, 'text/markdown'],
  [PROXY, '/docs/skill.md', 200, null, 'text/markdown'],
  [PROXY, '/docs/openapi.json', 200, null, 'application/json'],
  [PROXY, '/docs/api/search?query=payout', 200, null, 'application/json'],
  [PROXY, '/docs/advertisers/quickstart', 308, '/docs/brand/quickstart'],
  [PROXY, '/docs/advertisers/quickstart.md', 308, '/docs/brand/quickstart.md'],
  // /docs/brand has no page: it and the old /docs/advertisers home open the brand quickstart.
  [PROXY, '/docs/advertisers', 308, '/docs/brand/quickstart'],
  [PROXY, '/docs/advertisers.md', 308, '/docs/brand/quickstart.md'],
  [PROXY, '/docs/brand', 308, '/docs/brand/quickstart'],
  // /docs/api-reference has no page: it opens the API overview (it was a 404 until 17/10/2026).
  [PROXY, '/docs/api-reference', 308, '/docs/api'],
  [PROXY, '/docs/api-reference.md', 308, '/docs/api.md'],
  [PROXY, '/docs/api', 200, null, 'text/html'],
  // Sub-folders with no page open their first sidebar page (all were 404 until 18/10/2026).
  [PROXY, '/docs/brand/tracking', 308, '/docs/tracking/setup'],
  [PROXY, '/docs/brand/billing', 308, '/docs/brand/overdue-invoices'],
  [PROXY, '/docs/brand/cli', 308, '/docs/cli'],
  [PROXY, '/docs/partners/quickstart', 308, '/docs/partners#create-account'],
  [PROXY, '/docs/api-reference/integrations', 308, '/docs/integrations/stripe-checkout'],
  [PROXY, '/docs/tracking/setup', 200, null, 'text/html'],
  [DOCS, '/api-reference.md', 200, null, 'text/markdown'],
  [PROXY, '/docs/errors', 308, '/docs/api/errors'],
  [PROXY, '/docs/getting-started/glossary', 308, '/docs/glossary'],
  [PROXY, '/docs/getting-started/what-is-affitor', 308, '/docs'],
  // The getting-started index merged into the docs home (07/11/2026): the folder URL only.
  [PROXY, '/docs/getting-started', 308, '/docs'],
  [PROXY, '/docs/getting-started.md', 308, '/docs/index.md'],
  [PROXY, '/docs/how-it-works', 200, null, 'text/html'],
  [DOCS, '/getting-started.md', 200, null, 'text/markdown'],
  // Agent Integration merged into the CLI quickstart (07/11/2026).
  [PROXY, '/docs/api-reference/agent-integration', 308, '/docs/cli'],
  [PROXY, '/docs/api-reference/agent-integration.md', 308, '/docs/cli.md'],
  [DOCS, '/api-reference/agent-integration.md', 200, null, 'text/markdown'],
  // Framework recipes merged (08/11/2026): auth providers into the Next.js guide, Fastify into Node.js server.
  [PROXY, '/docs/api-reference/integrations/nextjs-clerk', 308, '/docs/integrations/nextjs'],
  [PROXY, '/docs/api-reference/integrations/nextjs-clerk.md', 308, '/docs/integrations/nextjs.md'],
  [PROXY, '/docs/api-reference/integrations/nextjs-nextauth', 308, '/docs/integrations/nextjs'],
  [PROXY, '/docs/api-reference/integrations/nextjs-nextauth.md', 308, '/docs/integrations/nextjs.md'],
  [PROXY, '/docs/api-reference/integrations/nextjs-supabase', 308, '/docs/integrations/nextjs'],
  [PROXY, '/docs/api-reference/integrations/nextjs-supabase.md', 308, '/docs/integrations/nextjs.md'],
  [PROXY, '/docs/api-reference/integrations/fastify', 308, '/docs/integrations/node'],
  [PROXY, '/docs/api-reference/integrations/fastify.md', 308, '/docs/integrations/node.md'],
  [PROXY, '/docs/integrations/nextjs', 200, null, 'text/html'],
  [DOCS, '/api-reference/integrations/fastify.md', 200, null, 'text/markdown'],
  // Payment Flow merged into Tracking Overview (08/11/2026).
  [PROXY, '/docs/brand/tracking/payment-flow', 308, '/docs/tracking'],
  [PROXY, '/docs/brand/tracking/payment-flow.md', 308, '/docs/tracking.md'],
  [PROXY, '/docs/tracking', 200, null, 'text/html'],
  [DOCS, '/brand/tracking/payment-flow.md', 200, null, 'text/markdown'],
  [PROXY, '/docs/blog/rewardful-alternatives', 308, '/blog/rewardful-alternatives'],
  [PROXY, '/blog/rewardful-alternatives', 200, null, 'text/html'],
  // Merged posts (13/10/2026): pages and .md twins 308 to the pricing comparison.
  [PROXY, '/blog/affiliate-software-pricing-comparison', 308, '/blog/best-affiliate-software-saas'],
  [PROXY, '/blog/free-affiliate-software-for-saas', 308, '/blog/best-affiliate-software-saas'],
  [PROXY, '/blog/affiliate-software-pricing-comparison.md', 308, '/blog/best-affiliate-software-saas.md'],
  [PROXY, '/blog/free-affiliate-software-for-saas.md', 308, '/blog/best-affiliate-software-saas.md'],
  [DOCS, '/blog/free-affiliate-software-for-saas', 301, 'https://affitor.com/blog/best-affiliate-software-saas'],
  // Accept: text/markdown on affitor.com/docs, /blog, /changelog (the alias is what affitor.com proxies to).
  [PROXY, '/docs/brand/quickstart', 200, null, 'text/markdown', MD],
  [PROXY, '/docs/brand/quickstart', 200, null, 'text/html', HTML],
  [PROXY, '/docs', 200, null, 'text/markdown', MD],
  [PROXY, '/docs', 200, null, 'text/html', HTML],
  [PROXY, '/blog/rewardful-alternatives', 200, null, 'text/markdown', MD],
  [PROXY, '/blog/rewardful-alternatives', 200, null, 'text/html', HTML],
  [PROXY, '/changelog/invite-partners', 200, null, 'text/markdown', MD],
  [PROXY, '/changelog/invite-partners', 200, null, 'text/html', HTML],
  [PROXY, '/changelog', 200, null, 'text/markdown', MD],
  [PROXY, '/changelog', 200, null, 'text/html', HTML],
  [PROXY, '/blog', 200, null, 'text/markdown', MD],
  [PROXY, '/blog', 200, null, 'text/html', HTML],
  [PROXY, '/docs/api/search?query=payout', 200, null, 'application/json', NO_TWIN],
  [PROXY, '/changelog/rss.xml', 200, null, 'application/rss+xml', NO_TWIN],
  [PROXY, '/docs/brand/quickstart.md', 200, null, 'text/markdown', NO_TWIN],
  // Not pages: the 404 stays a 404 for both Accept values (/changelog/context.md is the AI context
  // pack, never the answer for /changelog/context).
  [PROXY, '/docs/no-such-page', 404, null, undefined, NO_TWIN],
  [PROXY, '/docs/no-such-page', 404, null, undefined, NO_TWIN_HTML],
  [PROXY, '/changelog/context', 404, null, undefined, NO_TWIN],
  [PROXY, '/changelog/context', 404, null, undefined, NO_TWIN_HTML],
  [PROXY, '/blog/no-such-post', 404, null, undefined, NO_TWIN],
  // Redirects come first; the client negotiates again at the new URL.
  [PROXY, '/docs/advertisers/quickstart', 308, '/docs/brand/quickstart', undefined, REDIRECT_MD],
  [DOCS, '/blog/rewardful-alternatives', 301, 'https://affitor.com/blog/rewardful-alternatives', undefined, REDIRECT_MD],
  [DOCS, '/changelog/invite-partners', 301, 'https://affitor.com/changelog/invite-partners', undefined, REDIRECT_MD],
  // The old default share images live in public/docs/ (pages use affitor.com/api/og); the old URLs still answer.
  [PROXY, '/docs/opengraph-image.png', 200, null, 'image/png'],
  [PROXY, '/docs/twitter-image.png', 200, null, 'image/png'],
  [DOCS, '/opengraph-image.png', 200, null, 'image/png'],
];
const MODES = {
  '': [
    ...ALWAYS,
    [DOCS, '/', 200, null, 'text/html'],
    [DOCS, '/brand/quickstart', 200, null, 'text/html'],
    [DOCS, '/docs/brand/quickstart', 200, null, 'text/html'],
    [DOCS, '/docs/api/search?query=payout', 200, null, 'application/json'],
    [DOCS, '/advertisers/quickstart', 308, '/brand/quickstart'],
    [DOCS, '/advertisers', 308, '/brand/quickstart'],
    [DOCS, '/errors', 308, '/api/errors'],
    [DOCS, '/api-reference', 308, '/api'],
    [DOCS, '/getting-started', 308, '/'],
    [DOCS, '/api-reference/agent-integration', 308, '/cli'],
    [DOCS, '/api-reference/integrations/nextjs-clerk', 308, '/integrations/nextjs'],
    [DOCS, '/api-reference/integrations/fastify', 308, '/integrations/node'],
    [DOCS, '/brand/tracking/payment-flow', 308, '/tracking'],
    [DOCS, '/brand/quickstart', 200, null, 'text/markdown', MD],
    [DOCS, '/brand/quickstart', 200, null, 'text/html', HTML],
    [DOCS, '/', 200, null, 'text/markdown', MD],
    [DOCS, '/docs/brand/quickstart', 200, null, 'text/markdown', MD],
    [DOCS, '/docs/brand/quickstart', 200, null, 'text/html', HTML],
    [DOCS, '/advertisers/quickstart', 308, '/brand/quickstart', undefined, REDIRECT_MD],
  ],
  301: [
    ...ALWAYS,
    [DOCS, '/', 301, 'https://affitor.com/docs'],
    [DOCS, '/brand/quickstart', 301, 'https://affitor.com/docs/brand/quickstart'],
    [DOCS, '/docs/brand/quickstart', 301, 'https://affitor.com/docs/brand/quickstart'],
    [DOCS, '/advertisers/quickstart', 301, 'https://affitor.com/docs/brand/quickstart'],
    [DOCS, '/docs/advertisers/quickstart', 301, 'https://affitor.com/docs/brand/quickstart'],
    [DOCS, '/advertisers', 301, 'https://affitor.com/docs/brand/quickstart'],
    [DOCS, '/docs/mcp', 301, 'https://affitor.com/docs/ai/mcp'],
    [DOCS, '/mcp', 301, 'https://affitor.com/docs/ai/mcp'],
    [DOCS, '/docs/use-cases?ref=a', 301, 'https://affitor.com/docs?ref=a#workflows'],
    [DOCS, '/errors', 301, 'https://affitor.com/docs/api/errors'],
    [DOCS, '/api-reference', 301, 'https://affitor.com/docs/api'],
    [DOCS, '/getting-started', 301, 'https://affitor.com/docs'],
    [DOCS, '/api-reference/agent-integration', 301, 'https://affitor.com/docs/cli'],
    [DOCS, '/api-reference/integrations/nextjs-clerk', 301, 'https://affitor.com/docs/integrations/nextjs'],
    [DOCS, '/api-reference/integrations/fastify', 301, 'https://affitor.com/docs/integrations/node'],
    [DOCS, '/brand/tracking/payment-flow', 301, 'https://affitor.com/docs/tracking'],
    [DOCS, '/brand/quickstart', 301, 'https://affitor.com/docs/brand/quickstart', undefined, REDIRECT_MD],
  ],
  302: [
    ...ALWAYS,
    [DOCS, '/docs/api-reference/errors?q=2', 302, 'https://affitor.com/docs/api/errors?q=2'],
    [DOCS, '/brand/quickstart', 302, 'https://affitor.com/docs/brand/quickstart'],
    [DOCS, '/brand/quickstart', 302, 'https://affitor.com/docs/brand/quickstart', undefined, REDIRECT_MD],
  ],
};

// node:http, not fetch: fetch drops a custom Host header.
function get(host, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request({ port: PORT, path, headers: { host, ...headers } }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve(Object.assign(res, { body })));
    });
    req.on('error', reject);
    req.end();
  });
}

async function waitUp() {
  for (let i = 0; i < 60; i += 1) {
    try {
      await get(PROXY, '/docs');
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error('next start did not come up');
}

let failed = 0;
for (const [mode, cases] of Object.entries(MODES)) {
  const env = { ...process.env, PORT: String(PORT) };
  if (mode) env.DOCS_HOST_REDIRECT = mode;
  else delete env.DOCS_HOST_REDIRECT;
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/next/dist/bin/next'), 'start', '-p', String(PORT)], { cwd: ROOT, env, stdio: 'ignore' });
  try {
    await waitUp();
    console.log(`\n--- DOCS_HOST_REDIRECT=${mode || '(unset)'}`);
    if (!mode) await checkRedirects(`http://127.0.0.1:${PORT}`);
    for (const [host, path, status, location, type, neg] of cases) {
      const res = await get(host, path, neg?.accept ? { accept: neg.accept } : {});
      // Same-host redirects must stay relative: proxied through affitor.com, an absolute
      // Location would send the browser to the alias host.
      const got = res.headers.location ?? null;
      const type_ = res.headers['content-type'] || '';
      // Next appends its own RSC tokens to Vary, so look for the Accept token.
      const varyAccept = /(?:^|,)\s*accept\s*(?:,|$)/i.test(res.headers.vary || '');
      const ok = res.statusCode === status && got === location && (!type || type_.startsWith(type)) &&
        (neg?.vary === undefined || varyAccept === neg.vary) &&
        (!neg?.md || res.body.startsWith('---\nid: ')) &&
        (type !== 'text/html' || /<html[\s>]/.test(res.body));
      const shown = neg?.accept ? ` [accept ${neg.accept.split(',')[0]}; vary ${res.headers.vary ?? '-'}]` : '';
      console.log(`${ok ? 'PASS' : 'FAIL'} ${host}${path} -> ${res.statusCode} ${got ?? ''} ${type ? type_ : ''}${shown}`);
      if (!ok) failed += 1;
    }
    // The sitemap lists the blog index and its posts on affitor.com.
    {
      const xml = (await get(PROXY, '/sitemap.xml')).body;
      const want = ['https://affitor.com/blog', ...slugs('content/blog').map((s) => `https://affitor.com/blog/${s}`)];
      const missing = want.filter((url) => !xml.includes(`<loc>${url}</loc>`));
      console.log(`${missing.length ? 'FAIL' : 'PASS'} sitemap.xml lists /blog and ${want.length - 1} posts on affitor.com${missing.length ? `; missing: ${missing.join(', ')}` : ''}`);
      if (missing.length) failed += 1;
    }
    // affitor.com proxies /blog/*, /docs/* and /changelog/* to this app, so every root-relative
    // URL in zone HTML stays under /blog, /docs or /changelog (or /favicon.ico, which the dashboard has),
    // and every docs.affitor.com URL (assets) must answer here.
    for (const page of BLOG_PAGES) {
      const html = (await get(PROXY, page)).body;
      const urls = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
      const local = urls.filter((u) => u.startsWith('/') && !u.startsWith('//'));
      const bad = local.filter((u) => u !== '/favicon.ico' && !/^\/(?:blog|docs|changelog)(?:[/?#.]|$)/.test(u));
      const apexDocs = [];
      const ok = urls.length > 0 && bad.length === 0 && apexDocs.length === 0;
      console.log(`${ok ? 'PASS' : 'FAIL'} blog HTML ${page}: ${local.length} root-relative URLs under /blog, /docs or /changelog${bad.length ? `; outside: ${bad.join(', ')}` : ''}`);
      if (!ok) failed += 1;
      const docsHostUrls = [...new Set(urls.filter((u) => u.startsWith(`https://${DOCS}/`)))];
      let broken = 0;
      for (const url of docsHostUrls) {
        // /_next/image fetches its `url` from the production docs host, which does not have
        // this build's media yet; probe the source file it would fetch instead.
        const parsed = new URL(url);
        const target = parsed.pathname === '/_next/image' ? new URL(parsed.searchParams.get('url')) : parsed;
        if (target.host !== DOCS) continue;
        const res = await get(DOCS, target.pathname + target.search);
        const fine = res.statusCode === 200 ||
          (mode && res.statusCode === Number(mode) && (res.headers.location || '').startsWith('https://affitor.com/docs'));
        if (!fine) {
          broken += 1;
          console.log(`FAIL   ${url} -> ${res.statusCode} ${res.headers.location ?? ''}`);
        }
      }
      console.log(`${broken ? 'FAIL' : 'PASS'} blog HTML ${page}: ${docsHostUrls.length} docs.affitor.com links/assets answer`);
      failed += broken;
    }
  } finally {
    server.kill();
    await new Promise((r) => server.once('exit', r));
  }
}
if (failed) {
  console.error(`\nDocs host HTTP check FAILED (${failed})`);
  process.exit(1);
}
console.log('\nDocs host HTTP check passed');
