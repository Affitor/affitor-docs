import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import CHANGELOG_REDIRECTS from '@/lib/changelog-redirects.json';
import { POSTHOG_PUBLIC_KEY } from '@/lib/posthog';
import DOCS_REDIRECTS from '@/config/docs-redirects.json';
import TWIN_PAGES from '@/generated/markdown-twins.json';

// AI crawlers don't execute JS, so client-side PostHog never sees them —
// this middleware captures their hits server-side instead.
const AI_BOTS =
  /GPTBot|ClaudeBot|Claude-Web|PerplexityBot|Google-Extended|Bytespider|CCBot|anthropic-ai|OAI-SearchBot/i;

// Docs pages live under /docs here and are published at https://affitor.com/docs (the
// dashboard proxies /docs/* and /blog/* through the Vercel production alias,
// affitor-docs.vercel.app; Vercel external rewrites send that alias as Host, so
// proxied requests never match DOCS_HOST and cannot loop).
//
// docs.affitor.com still answers every old URL:
//  - blog pages 301 to affitor.com/blog<path> (always on);
//  - pages: with DOCS_HOST_REDIRECT=301 (or 302 while baking) they redirect to
//    affitor.com/docs<path> in one hop; unset, they are served in place from /docs<path>,
//    so the docs deploy can go out before the dashboard proxies /docs (no broken window);
//  - files that moved under /docs (.md twins, skill.md, llms*.txt, openapi.yaml, logo,
//    favicons, default og/twitter images, images/, changelog/ screenshots) are always served in place with a
//    canonical Link header: agents are told to fetch docs.affitor.com/skill.md and
//    some fetchers refuse a cross-host redirect. Other files pass through.
// Renamed pages and the old /docs/blog prefix resolve on every host (currentPath).
// Preview deployments have their own host and only get the renames.
const DOCS_HOST = 'docs.affitor.com';
const BLOG_PAGE = /^\/blog(?:\/[^.]*)?$/;
const FILE = /\.[^/]+$/;
const MOVED_FILE =
  /^\/(?:.+\.md|llms\.txt|llms-full\.txt|openapi\.(?:yaml|json)|affitor-logo\.svg|favicon\.svg|favicon-(?:32|64)\.png|icon-512\.png|apple-touch-icon\.png|(?:opengraph|twitter)-image\.png|images\/.+|changelog\/.+\.[^/]+)$/;

const PAGE_MOVES = new Map<string, string>(Object.entries(DOCS_REDIRECTS));

// Resolve old prefixes in order. An earlier alias can point to a later one.
const RENAMES: [string, string][] = [
  ['/docs/advertisers/tracking/pageview-tracker-click', '/docs/brand/tracking/click-tracking'],
  ['/docs/advertisers', '/docs/brand'],
  ['/docs/getting-started/what-is-affitor', '/docs'],
  ['/docs/getting-started/glossary', '/docs/support/glossary'],
  ['/docs/errors', '/docs/api-reference/errors'],
  ['/docs/blog', '/blog'],
  // Merged into the pricing comparison (13/10/2026); the .md twins follow.
  ['/blog/affiliate-software-pricing-comparison', '/blog/best-affiliate-software-saas'],
  ['/blog/free-affiliate-software-for-saas', '/blog/best-affiliate-software-saas'],
  // Partner invites were archived (21/10/2026); the guide goes to reviewing applications.
  ['/docs/brand/quickstart/inviting-partners', '/docs/brand/quickstart/partner-approval-quality-control'],
  // Merged into the CLI quickstart (07/11/2026); a single page, nothing lives under it.
  ['/docs/api-reference/agent-integration', '/docs/brand/cli/quickstart'],
  // Framework recipes merged (08/11/2026): the auth providers are tabs in Step 2 of the Next.js
  // guide, Fastify a tab of the Node.js server guide. Single pages, nothing lives under them.
  ['/docs/api-reference/integrations/nextjs-clerk', '/docs/api-reference/integrations/nextjs'],
  ['/docs/api-reference/integrations/nextjs-nextauth', '/docs/api-reference/integrations/nextjs'],
  ['/docs/api-reference/integrations/nextjs-supabase', '/docs/api-reference/integrations/nextjs'],
  ['/docs/api-reference/integrations/fastify', '/docs/api-reference/integrations/node-express'],
  // Merged into Tracking Overview (08/11/2026): its steps are the From Click to Commission section.
  // A single page, nothing lives under it.
  ['/docs/brand/tracking/payment-flow', '/docs/brand/tracking/tracking-overview'],
];

// Folder URLs with no page of their own -> the page that opens the folder. Exact path only, also
// after a rename, so /docs/advertisers lands on /docs/brand/quickstart in one hop while
// /docs/advertisers/<page> keeps its /docs/brand/<page>. Drop an entry if its folder gets an index page.
const FOLDER_HOMES: Record<string, string> = {
  '/docs/brand': '/docs/brand/quickstart',
  '/docs/api-reference': '/docs/api-reference/overview',
  // Each opens the first page of its sidebar group (all were 404 until 18/10/2026).
  '/docs/brand/tracking': '/docs/brand/tracking/quickstart-integration',
  '/docs/brand/billing': '/docs/brand/billing/overdue-policy',
  '/docs/brand/cli': '/docs/brand/cli/quickstart',
  '/docs/partners/quickstart': '/docs/partners/quickstart/create-account',
  '/docs/api-reference/integrations': '/docs/api-reference/integrations/stripe',
  // Its index merged into the docs home (07/11/2026). Exact path only: the pages under it stay.
  '/docs/getting-started': '/docs',
};

// The changelog left the docs for its own zone, affitor.com/changelog (14/10/2026). Absolute and
// permanent on every host: the old /docs/changelog page and twin, and on docs.affitor.com every
// changelog page, twin, the feeds (rss.xml, changelog.json) and context.md. Old screenshots
// (/changelog/<dir>/<file>.png) keep MOVED_FILE.
const OLD_CHANGELOG = /^\/docs\/changelog(\.md)?\/?$/;
const DOCS_HOST_CHANGELOG = /^\/changelog(?:\.md|\.json|\/rss\.xml|\/[^.]*?(?:\.md)?)?\/?$/;

const changelogRenames = new Map(Object.entries(CHANGELOG_REDIRECTS));

export function changelogMove(path: string, host: string | null): string | null {
  // Send legacy entries directly to the current page or Markdown twin, leaving media alone.
  const entry = path.match(/^\/changelog\/([a-z0-9-]+)(\.md)?\/?$/);
  const slug = entry && changelogRenames.get(entry[1]);
  if (entry && slug) return `${host === DOCS_HOST ? 'https://affitor.com' : ''}/changelog/${slug}${entry[2] ?? ''}`;
  const old = path.match(OLD_CHANGELOG);
  if (old) return `https://affitor.com/changelog${old[1] ?? ''}`;
  if (host === DOCS_HOST && DOCS_HOST_CHANGELOG.test(path)) return `https://affitor.com${path.replace(/(.)\/$/, '$1')}`;
  return null;
}

// Pages that left the docs for another affitor.com page: absolute and permanent on every host,
// the .md twin included (the dashboard has no twins, so it lands on the page). The Refer Program
// terms have one copy at /legal/refer-program since 16/10/2026 (dashboard src/content/legal).
const MOVED_OUT: Record<string, string> = {
  '/docs/partners/refer-program': 'https://affitor.com/legal/refer-program',
};

export function movedOut(path: string, host: string | null): string | null {
  const page = path.replace(/(?:\.md|\/)$/, '');
  return MOVED_OUT[host === DOCS_HOST && !/^\/docs(?:\/|$)/.test(page) ? `/docs${page}` : page] ?? null;
}

/** The current path for a renamed page or its .md twin, or null when nothing changed. */
export function currentPath(path: string): string | null {
  const md = path.endsWith('.md');
  if (FILE.test(path) && !md) return null;
  const base = md ? path.slice(0, -3) : path;
  // Earlier aliases can land on another alias or on a page that has since moved.
  // Resolve prefixes first, then the exact folder and page. Keep the HTTP hop count at one.
  let renamed = base;
  for (const [from, to] of RENAMES) {
    if (renamed === from || renamed.startsWith(`${from}/`)) renamed = to + renamed.slice(from.length);
  }
  const old = FOLDER_HOMES[renamed] ?? renamed;
  const target = PAGE_MOVES.get(old) ?? old;
  if (target === base) return null;
  if (!md) return target;
  const [page] = target.split('#');
  return `${page === '/docs' ? '/docs/index' : page}.md`;
}

// Query parameters precede a section fragment even when a redirect adds that fragment.
function withSearch(path: string, search: string): string {
  const hash = path.indexOf('#');
  return hash < 0 ? path + search : path.slice(0, hash) + search + path.slice(hash);
}

/** RFC 9110 qvalue: 0 to 1, at most three decimals. */
const QVALUE = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;

/**
 * Use the same Markdown negotiation rule as the main website. Return true when
 * Accept names `text/markdown` (q > 0) at least as much as HTML, whose weight comes from the most
 * specific of `text/html`, `text/*` and `*\/*`. An agent sends it, a browser never does.
 */
export function wantsMarkdown(accept: string | null | undefined): boolean {
  let markdown = 0;
  const html: Record<string, number> = {};
  for (const range of (accept ?? '').split(',')) {
    const [type, ...params] = range.split(';').map((part) => part.trim().toLowerCase());
    const q = params.find((param) => param.startsWith('q='))?.slice(2);
    if (q !== undefined && !QVALUE.test(q)) continue;
    const weight = q === undefined ? 1 : Number(q);
    if (type === 'text/markdown') markdown = Math.max(markdown, weight);
    else if (type === 'text/html' || type === 'text/*' || type === '*/*') html[type] = Math.max(html[type] ?? 0, weight);
  }
  const htmlWeight = html['text/html'] ?? html['text/*'] ?? html['*/*'] ?? 0;
  return markdown > 0 && markdown >= htmlWeight;
}

// Every page with a real `.md` twin: docs pages, blog posts, the changelog index and entries
// (scripts/gen-llms.js writes the list from the content tree; check-agent-surface.mjs pins it).
// Anything else, including unknown pages and /changelog/context, is left alone.
const TWINS = new Set<string>(TWIN_PAGES);

/** The `.md` twin of a page path in the /docs layout, or null when it has none. */
export function markdownTwin(path: string): string | null {
  if (!TWINS.has(path)) return null;
  return path === '/docs' ? '/docs/index.md' : `${path}.md`;
}

/**
 * `Accept: text/markdown` on a page with a twin gets the twin (rewrite), anyone else gets `html`
 * responses. Both get Vary: Accept here, but it does not survive on Vercel: Next 16 app-router
 * pages replace Vary (build/templates/app-page.js) and the deployed twin answer carries Next's Vary
 * too (`next start` keeps it on the twin only). The answers stay apart anyway: the twin is a rewrite
 * with its own cache key, and both are max-age=0, must-revalidate with different ETags.
 */
function negotiate(req: NextRequest, path: string, html: NextResponse) {
  const twin = markdownTwin(path);
  if (!twin) return html;
  const res = wantsMarkdown(req.headers.get('accept'))
    ? NextResponse.rewrite(new URL(`${twin}${req.nextUrl.search}`, req.url))
    : html;
  res.headers.set('Vary', 'Accept');
  return res;
}

function redirectStatus(): 301 | 302 | null {
  const value = process.env.DOCS_HOST_REDIRECT;
  return value === '301' || value === '302' ? Number(value) as 301 | 302 : null;
}

// Same-host redirect. Next turns a same-origin Location into a relative one, so on a
// request proxied through affitor.com it resolves on affitor.com, not on the alias.
function movedTo(req: NextRequest, location: string) {
  return NextResponse.redirect(new URL(location, req.url), 308);
}

function serve(req: NextRequest, path: string) {
  const res = NextResponse.rewrite(new URL(`${path}${req.nextUrl.search}`, req.url));
  res.headers.set('Link', `<https://affitor.com${path}>; rel="canonical"`);
  return res;
}

function docsHost(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname === '/docs.md') return serve(req, '/docs/index.md');
  if (pathname === '/docs/api/search') return NextResponse.next();
  if (BLOG_PAGE.test(pathname)) {
    // Next already 308s /blog/ to /blog before middleware; strip it anyway so a
    // direct call never emits a trailing-slash URL. A renamed post goes to its new slug in one hop.
    const post = pathname.replace(/\/$/, '');
    return NextResponse.redirect(`https://affitor.com${currentPath(post) ?? post}${search}`, 301);
  }
  const page = !FILE.test(pathname);
  const moved = MOVED_FILE.test(pathname) && !/^\/(?:docs|blog)\//.test(pathname);
  if (!page && !moved) {
    const renamed = currentPath(pathname);
    return renamed ? serve(req, renamed) : NextResponse.next();
  }
  // The path this URL means in the /docs layout, then any rename applied.
  const trimmed = pathname.replace(/(.)\/$/, '$1');
  const inLayout = /^\/(?:docs|blog)(?:\/|$)/.test(trimmed) ? trimmed : `/docs${trimmed === '/' ? '' : trimmed}`;
  const target = currentPath(inLayout) ?? inLayout;

  if (!page) return serve(req, target);
  // The blog already moved for good (always 301); docs pages follow DOCS_HOST_REDIRECT.
  const status = target.startsWith('/blog') ? 301 : redirectStatus();
  if (status) return NextResponse.redirect(`https://affitor.com${withSearch(target, search)}`, status);
  if (target !== inLayout) {
    // Redirects off: keep the docs host on its root layout for renamed pages.
    return movedTo(req, withSearch(target.replace(/^\/docs(?=\/|#|$)/, '').replace(/^#/, '/#') || '/', search));
  }
  const html = target === pathname ? NextResponse.next() : NextResponse.rewrite(new URL(`${target}${search}`, req.url));
  return negotiate(req, target, html);
}

export function middleware(req: NextRequest, event: NextFetchEvent) {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY || POSTHOG_PUBLIC_KEY;
  const match = req.headers.get('user-agent')?.match(AI_BOTS);

  if (key && match) {
    const bot = match[0];
    // Fire-and-forget: waitUntil keeps the capture alive after the response
    // returns, the 1s timeout bounds it, and .catch() swallows every failure.
    // This must never block or fail the response.
    event.waitUntil(
      fetch('https://us.i.posthog.com/capture/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: key,
          event: 'ai_crawler_hit',
          distinct_id: `bot:${bot.toLowerCase()}`,
          properties: { bot, path: req.nextUrl.pathname },
        }),
        signal: AbortSignal.timeout(1000),
      }).catch(() => {}),
    );
  }

  const host = req.headers.get('host')?.split(':', 1)[0].toLowerCase() ?? null;
  const elsewhere = changelogMove(req.nextUrl.pathname, host) ?? movedOut(req.nextUrl.pathname, host);
  if (elsewhere) return NextResponse.redirect(new URL(`${elsewhere}${req.nextUrl.search}`, req.url), 301);

  if (host === DOCS_HOST) return docsHost(req);

  const renamed = currentPath(req.nextUrl.pathname);
  if (renamed) return movedTo(req, withSearch(renamed, req.nextUrl.search));
  return negotiate(req, req.nextUrl.pathname, NextResponse.next());
}

export const config = {
  // Skip build assets and favicon (assetPrefix serves /_next/* from DOCS_HOST, so
  // they must never redirect); keep .md twins and llms.txt — bots fetching the
  // machine surface is exactly the signal we want ("which posts are in the answer
  // pool").
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
