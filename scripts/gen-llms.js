#!/usr/bin/env node
/**
 * Regenerate the compact agent entry point (public/docs/llms.txt: every docs page, grouped as the
 * sidebar groups them), src/generated/markdown-twins.json (every page with a .md twin, which the
 * middleware negotiates `Accept: text/markdown` for) and src/generated/help-guides.json (the guides and
 * their sections that Help search can suggest). All are committed; prebuild rewrites them and
 * check-agent-surface.mjs fails when one differs from the content tree.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loader } from 'fumadocs-core/source';
import { JSON_SCHEMA, load } from 'js-yaml';
import { helpPages } from '../src/lib/help-markdown.mjs';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
// Docs and blog are proxied at affitor.com/docs and affitor.com/blog (multi-zone).
const SITE = 'https://affitor.com/docs';
const BLOG_SITE = 'https://affitor.com/blog';

// Use the same YAML rules as the source inventory, including quoted titles and descriptions.
function frontmatter(file) {
  const header = readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!header) throw new Error(`Missing frontmatter in ${file}`);
  return load(header[1], { schema: JSON_SCHEMA });
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return walk(path);
    return /\.mdx?$/.test(entry.name) || entry.name === 'meta.json' ? [path] : [];
  });
}

/** The docs pages as Fumadocs sees them (URLs, sidebar tree), from content/docs. */
function docsSource() {
  const dir = join(ROOT, 'content/docs');
  const files = walk(dir).sort().map((file) => ({
    type: file.endsWith('.json') ? 'meta' : 'page',
    path: relative(dir, file),
    absolutePath: file,
    data: file.endsWith('.json') ? JSON.parse(readFileSync(file, 'utf8')) : frontmatter(file),
  }));
  return loader({ baseUrl: '/docs', source: { files } });
}

const json = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const help = () => helpPages(json('src/components/docs/help-book.json'));

/** Traverse the same MDX pages and groups as the sidebar. The landing page has an explicit index twin. */
function sections() {
  const source = docsSource();
  const { groups } = JSON.parse(readFileSync(join(ROOT, 'content/docs/meta.json'), 'utf8'));
  const pages = new Map(source.getPages().map((page) => [page.url, page.data.title]));
  const sections = groups.map(({ title, sections }) => {
    const lines = sections.flatMap(({ items }) => items.map(({ url }) => {
      const name = pages.get(url);
      if (!name) throw new Error(`Sidebar target missing or duplicated: ${url}`);
      pages.delete(url);
      return `- [${name}](${SITE}/${url.replace(/^\/docs\/?/, '') || 'index'}.md)`;
    }));
    return `## ${title}\n\n${lines.join('\n')}`;
  });
  if (pages.size) throw new Error(`Unlisted docs: ${[...pages.keys()].join(', ')}`);
  return sections.join('\n\n');
}

export function generateLlms() {
  return `# Affitor Documentation

> Documentation for Affitor affiliate programs, tracking, commissions, and payouts.

## For coding agents

- [Agent integration runbook](${SITE}/skill.md): Integrate tracking and verify it end-to-end.
- [OpenAPI specification](${SITE}/openapi.yaml) for tracking requests and responses.
- [Connect an AI app](${SITE}/ai/connect.md) with your Affitor account and review the permissions it requests.
- [Complete documentation](${SITE}/llms-full.txt): Every documentation page, blog post, and changelog entry, with page identifiers and source metadata.
- [Sitemap](https://affitor.com/sitemap.xml): Every public page on affitor.com, including the docs and the blog.

${sections()}

## Help

${help().map(({ id, topic, title, article }) => `- [${topic ? title : article.slug.replaceAll('-', ' ')}](${SITE}/${id}.md)`).join('\n')}

## Blog and changelog

- [Blog](${BLOG_SITE}): The canonical blog home. All posts are included in the complete documentation above.
- [Changelog](https://affitor.com/changelog.md): Every changelog entry, newest first, with open deprecations on top. Each entry also has its own twin at its URL + .md.
- [Changelog JSON](https://affitor.com/changelog.json): Every entry as data (points, learn-more link, media files, AI context), newest first, with the brand kit.
- [Changelog context for AI](https://affitor.com/changelog/context.md): Brand, facts that hold everywhere and what never to say, for AI-made posts and videos.
`;
}

const mdxSlugs = (dir) => readdirSync(join(ROOT, dir)).filter((file) => file.endsWith('.mdx')).map((file) => file.slice(0, -4));

/**
 * Page paths with a real .md twin (src/app/llms.md): docs pages, the blog index and its posts
 * (content/blog), the changelog index and its entries (content/changelog/*.mdx). Sorted, so the file
 * is deterministic.
 */
export function generateTwins() {
  const paths = [
    ...docsSource().getPages().map((page) => page.url),
    ...help().map(({ id }) => `/docs/${id}`),
    '/blog',
    ...mdxSlugs('content/blog').map((slug) => `/blog/${slug}`),
    '/changelog',
    ...mdxSlugs('content/changelog').map((slug) => `/changelog/${slug}`),
  ].sort();
  return `${JSON.stringify(paths, null, 2)}\n`;
}

/** Every guide with its sections, plus the API error codes: what Help search can point to outside Help. */
export function generateHelpGuides() {
  const { technical } = json('src/components/docs/help-search.json');
  const pages = new Map(docsSource().getPages().map((page) => [page.url, readFileSync(page.absolutePath, 'utf8')]));
  const guides = json('content/docs/meta.json').groups
    .flatMap(({ sections }) => sections.flatMap(({ items }) => items))
    .filter(({ url }) => url !== '/docs/help')
    .map(({ title, url, description, keywords = [] }) => {
      const headings = [...pages.get(url).replace(/```[\s\S]*?```/g, '').matchAll(/^#{2,3} (.*?)\s*\[#([a-z0-9-]+)\]\s*$/gm)];
      return [title, url, description, keywords, headings.map(([, text, id]) => [text, `${url}#${id}`]), technical.includes(url)];
    });
  return `${JSON.stringify({ guides, errorIds: json('scripts/error-codes.json').map(({ code }) => code) }, null, 1)}\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const output = generateLlms();
  if (process.argv.includes('--stdout')) {
    process.stdout.write(output);
  } else {
    writeFileSync(join(ROOT, 'public/docs/llms.txt'), output);
    console.log(`public/docs/llms.txt regenerated: ${Buffer.byteLength(output)} bytes.`);
    const twins = generateTwins();
    mkdirSync(join(ROOT, 'src/generated'), { recursive: true });
    writeFileSync(join(ROOT, 'src/generated/markdown-twins.json'), twins);
    console.log(`src/generated/markdown-twins.json regenerated: ${JSON.parse(twins).length} pages.`);
    const guides = generateHelpGuides();
    writeFileSync(join(ROOT, 'src/generated/help-guides.json'), guides);
    console.log(`src/generated/help-guides.json regenerated: ${JSON.parse(guides).guides.length} guides.`);
  }
}
