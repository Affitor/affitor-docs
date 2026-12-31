#!/usr/bin/env node
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loader } from 'fumadocs-core/source';
import { flattenTree } from 'fumadocs-core/page-tree';
import { load, JSON_SCHEMA } from 'js-yaml';
import { parse as parseHtml } from 'parse5';
import { generateHelpGuides, generateLlms, generateTwins } from './gen-llms.js';
import { checkTrackingContract } from './tracking-contract.mjs';
import { docsMarkdown } from '../src/lib/docs-markdown.mjs';
import { helpMarkdown, helpPages } from '../src/lib/help-markdown.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, '.next/server/app');
// Docs pages are served at affitor.com/docs (multi-zone), the blog at affitor.com/blog.
const ORIGIN = 'https://affitor.com';
const SITE = `${ORIGIN}/docs`;
const HELP_BOOK = join(ROOT, 'src/components/docs/help-book.json');
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/;
// Same rule as src/lib/agent-md.ts: a heading's custom id stays out of the twin.
const HEADING_ID = /^(#{1,6} .*?)[ \t]*\[#[a-z][a-z0-9-]*\][ \t]*$/gm;
// Mirror of DOC_KINDS in source.config.ts.
const DOC_KINDS = ['concept', 'quickstart', 'guide', 'reference', 'terms', 'explainer', 'faq'];
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const read = (path) => readFileSync(path, 'utf8');
const redirects = JSON.parse(read(join(ROOT, 'src/lib/changelog-redirects.json')));
const originalSlugs = new Map(Object.entries(redirects).map(([old, current]) => [current, old]));
const originalSlug = (slug) => originalSlugs.get(slug) ?? slug;
// The .md twin URL: the docs landing (/docs) has /docs/index.md, every other page <url>.md.
const markdownUrl = (page) => (page.id === 'index' ? `${SITE}/index.md` : `${page.url}.md`);
const json = (path) => JSON.parse(read(path));

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  }).sort();
}

function document(file) {
  const raw = read(file);
  const match = raw.match(FRONTMATTER);
  assert.ok(match, `Missing source frontmatter: ${relative(ROOT, file)}`);
  return {
    ...load(match[1], { schema: JSON_SCHEMA }),
    raw,
    file,
  };
}

function markdown(data, fallbackTitle) {
  const title = data.title ?? fallbackTitle;
  const head = data.description ? `# ${title}\n\n> ${data.description}` : `# ${title}`;
  return `${head}\n\n${data.raw.replace(FRONTMATTER, '').replace(HEADING_ID, '$1').trim()}\n`;
}

/**
 * `layout: comparison` posts: the FAQ rendered in the body must say exactly what the frontmatter
 * `faq` (FAQPage JSON-LD) says, and every logo the comparison components can draw must exist.
 */
function checkComparison(data, id) {
  const block = data.raw.match(/\n<Faq>\n([\s\S]*?)\n<\/Faq>\n/);
  assert.ok(block, `${id}: comparison post needs a <Faq> block`);
  const body = block[1].split(/^### /m).slice(1).map((item) => {
    const [q, ...a] = item.trim().split('\n');
    return { q: q.trim(), a: a.join('\n').trim() };
  });
  assert.deepEqual(body, data.faq ?? [], `${id}: <Faq> questions and answers must match frontmatter faq`);
  const registry = read(join(ROOT, 'src/components/blog/comparison/tools.ts'));
  for (const [, logo] of registry.matchAll(/logo: '([^']+)'/g)) {
    assert.ok(existsSync(join(ROOT, 'public/blog/logos', logo)), `comparison logo public/blog/logos/${logo} is missing`);
  }
}

// The sidebar and home cards use the grouped catalogue. Fumadocs still owns page discovery.
function checkCatalog(source, meta) {
  const expected = ['Get started', 'Brands', 'Partners', 'Developers', 'Resources'];
  assert.deepEqual(meta.groups.map((g) => g.title), expected, 'docs audience groups');
  assert.deepEqual(source.pageTree.children.filter((n) => n.type === 'separator').map((n) => n.name), expected, 'Fumadocs groups');
  const all = meta.groups.flatMap((g) => g.sections.flatMap((s) => s.items));
  const items = new Map(all.map((item) => [item.url, item]));
  assert.equal(items.size, all.length, 'Duplicate sidebar page');
  assert.equal(new Set(all.map((item) => item.id)).size, all.length, 'Duplicate sidebar id');
  assert.deepEqual([...items.keys()].sort(), source.getPages().map((page) => page.url).sort(), 'Sidebar must list each MDX page once');
  for (const page of source.getPages()) {
    const item = items.get(page.url);
    for (const key of ['title', 'description', 'kind']) {
      assert.equal(item[key], page.data[key], `${page.url}: stale ${key} in meta.json`);
    }
    assert.ok(item.description.length >= 70 && item.description.length <= 160, `${page.url}: description length`);
    assert.ok([item.title, item.label, item.description].every((s) => s && !/[—–]/.test(s)), `${page.url}: check card text`);
  }
  return items;
}

// Check source parity as well as serialization: wrappers disappear, and examples, fields and links survive.
function docBody(page, media) {
  const raw = page.data.raw.replace(FRONTMATTER, '');
  const body = docsMarkdown(raw, media);
  assert.doesNotMatch(body, /<\/?(?:ParamField|ParamList|AgentPrompt|PageMeta|StepMedia|CodeGroup|Flow|FlowStep|VerifySuccess|NextStep|HomeMarkdown|ExploreGrid|WorkflowTable)\b/, `${page.url}: MDX leaked into Markdown`);
  for (const [block] of raw.matchAll(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm)) {
    assert.ok(body.includes(block), `${page.url}: code example changed in the Markdown twin`);
  }
  for (const [, field] of raw.matchAll(/<ParamField name="([^"]+)"/g)) {
    assert.ok(body.includes(`**\`${field}\`**`), `${page.url}: missing parameter ${field}`);
  }
  if (page.url === '/docs/api/track-sale') {
    for (const [name, type] of [['transaction_id', 'string'], ['amount_cents', 'integer']]) {
      assert.ok(body.includes('**`' + name + '`** (' + type + ', conditional)'),
        name + ' is only required for live sales, not a single test event');
    }
  }
  for (const [, target] of raw.matchAll(/<NextStep\b[^>]* href="([^"]+)"/g)) {
    assert.ok(body.includes(`](${decodeEntities(target)})`), `${page.url}: missing next step`);
  }
  for (const [, name] of raw.matchAll(/<StepMedia name="([^"]+)"/g)) {
    assert.ok(body.includes(`](${media[name].desktop.src})`), `${page.url}: missing illustration ${name}`);
  }
  return markdown({ ...page.data, raw: body }, page.url);
}

function inventory() {
  const docsDir = join(ROOT, 'content/docs');
  // Use the installed loader's URL rules without importing the production renderer.
  const files = walk(docsDir).filter((file) => /\.mdx?$/.test(file) || /\/meta\.json$/.test(file));
  const source = loader({
    baseUrl: '/docs',
    source: {
      files: files.map((file) => ({
        type: file.endsWith('.json') ? 'meta' : 'page',
        path: relative(docsDir, file),
        absolutePath: file,
        data: file.endsWith('.json') ? json(file) : document(file),
      })),
    },
  });
  const meta = json(join(docsDir, 'meta.json'));
  const catalog = checkCatalog(source, meta);
  // Each page is listed by exactly one meta.json entry. Fumadocs keeps the first tree that lists a
  // page and silently drops any later listing, so the tree count below cannot see a page listed in
  // two meta.json files (adding a page to a second tree would pass CI and change nothing).
  const listings = new Map();
  for (const meta of files.filter((file) => file.endsWith('/meta.json'))) {
    const where = relative(ROOT, meta);
    for (const entry of json(meta).pages ?? []) {
      // Group labels (---Group---, ---) and links ([Text](url)) are not pages.
      if (/^---(?:.*---)?$/.test(entry) || /^(?:external:)?(?:\[[^\]]*\])+\([^)]*\)$/.test(entry)) continue;
      const path = join(dirname(relative(docsDir, meta)), entry);
      const page = ['.mdx', '.md'].map((ext) => `${path}${ext}`).find((file) => existsSync(join(docsDir, file)));
      if (page) listings.set(page, [...(listings.get(page) ?? []), where]);
      else assert.ok(existsSync(join(docsDir, path, 'meta.json')), `${where}: "${entry}" is not a page or a folder with its own meta.json`);
    }
  }
  for (const [page, metas] of listings) {
    assert.equal(metas.length, 1, `content/docs/${page} is listed ${metas.length} times (${metas.join(', ')}); list it once, in one meta.json`);
  }
  // Every page sits in exactly one sidebar tree (a meta.json lists it; pointer links have no $ref),
  // so none is reachable only by URL.
  const listed = flattenTree(source.pageTree.children).filter((node) => node.$ref).map((node) => node.url);
  for (const page of source.getPages()) {
    assert.equal(listed.filter((url) => url === page.url).length, 1, `${page.url}: list it once in a content/docs meta.json`);
  }
  const docs = source.getPages().map((page) => {
    const id = page.url.replace(/^\/docs\/?/, '') || 'index';
    // The content date is last_updated (set by whoever edits the page), never date/updated.
    assert.equal(page.data.date, undefined, `${id}: docs use last_updated, not date`);
    assert.equal(page.data.updated, undefined, `${id}: docs use last_updated, not updated`);
    assert.ok(DOC_KINDS.includes(page.data.kind), `${id}: kind must be one of ${DOC_KINDS.join(', ')}`);
    assert.equal(typeof page.data.last_updated, 'string', `${id}: missing last_updated`);
    assert.match(page.data.last_updated, ISO_DAY, `${id}: last_updated must be YYYY-MM-DD`);
    if (page.data.kind === 'terms') {
      // A terms page states "Last updated: <Month D, YYYY>" in its header; it must be last_updated.
      const [y, m, d] = page.data.last_updated.split('-').map(Number);
      const long = `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${d}, ${y}`;
      assert.ok(page.data.raw.includes(`Last updated: ${long}`), `${id}: terms header must say "Last updated: ${long}" (last_updated)`);
    }
    return {
      id, type: 'doc', url: `${ORIGIN}${page.url}`, kind: page.data.kind,
      updated: page.data.last_updated, sourceDate: page.data.last_updated,
      articleId: catalog.get(page.url).id,
      body: docBody(page, meta.media),
      title: page.data.title, description: page.data.description,
    };
  });
  const blogDir = join(ROOT, 'content/blog');
  const posts = walk(blogDir).filter((file) => /\.mdx?$/.test(file)).map((file) => {
    const data = document(file);
    const id = `blog/${relative(blogDir, file).replace(/\.mdx$/, '')}`;
    assert.equal(typeof data.date, 'string', `${id}: missing frontmatter date`);
    assert.match(data.date, ISO_DAY, `${id}: date must be YYYY-MM-DD`);
    if (data.updated !== undefined) {
      assert.equal(typeof data.updated, 'string', `${id}: updated must be a string`);
      assert.match(data.updated, ISO_DAY, `${id}: updated must be YYYY-MM-DD`);
    }
    if (data.layout === 'comparison') checkComparison(data, id);
    return {
      id, type: 'blog', url: `${ORIGIN}/${id}`,
      updated: data.updated ?? data.date,
      sourceDate: data.updated ?? data.date,
      body: markdown(data, id),
      date: data.date, category: data.category, title: data.title, description: data.description,
      authors: data.authors, hasUpdate: data.updated !== undefined, dateStyle: data.dateStyle, metaDescription: data.metaDescription,
    };
  });
  const book = json(HELP_BOOK);
  const help = helpPages(book).map((page) => {
    assert.match(page.updated, ISO_DAY, `${page.id}: updated must be YYYY-MM-DD`);
    return {
      ...page, type: 'doc', kind: 'faq', url: `${SITE}/${page.id}`, articleId: page.id, sourceDate: page.updated,
      body: helpMarkdown(page, book, meta.media),
    };
  });
  return [...docs, ...help, blogIndexInventory(posts), ...posts, ...changelogInventory()];
}

/** Help topics and articles: every article sits in its topic, and every link, image and share card resolves. */
function checkHelp(media) {
  const book = json(HELP_BOOK);
  const search = json(join(ROOT, 'src/components/docs/help-search.json'));
  const keys = Object.keys(book.articles);
  assert.deepEqual(Object.values(book.topics).flatMap((topic) => topic.ids).sort(), [...keys].sort(), 'Help: list each article in one topic');
  assert.deepEqual(Object.keys(search.alias).sort(), [...keys].sort(), 'Help: each article needs search phrases');
  const home = read(join(ROOT, 'content/docs/help/index.mdx'));
  const targets = [...Object.values(search.support).map((item) => ['help-search.json', item.href]), ...search.technical.map((url) => ['help-search.json', url])];
  for (const [key, article] of Object.entries(book.articles)) {
    assert.equal(article.key, key, `Help ${key}: key`);
    assert.ok(book.topics[article.topic]?.ids.includes(key), `Help ${key}: topic`);
    assert.ok(home.includes(`- [${article.title}](/docs/help/article/${article.slug})`), `Help ${key}: list it in content/docs/help/index.mdx`);
    for (const other of article.related) assert.ok(other !== key && keys.includes(other), `Help ${key}: related article ${other}`);
    assert.equal(new Set(article.sections.map((s) => s.key)).size, article.sections.length, `Help ${key}: duplicate section`);
    for (const section of article.sections) {
      assert.ok(!section.image || media[section.image], `Help ${key}: unknown image ${section.image}`);
      for (const { href } of section.actions) assert.match(href, /^https:\/\/affitor\.com\//, `Help ${key}: ${href}`);
      if (section.table) assert.equal(new Set(section.table.map((row) => row.length)).size, 1, `Help ${key}: table columns in ${section.key}`);
    }
    for (const { href } of article.guides) targets.push([key, href]);
  }
  for (const [where, target] of targets) {
    const [path, anchor] = target.split('#');
    const file = join(APP, `${path.slice(1)}.html`);
    assert.ok(existsSync(file), `Help ${where}: ${target} is not a page`);
    if (anchor) assert.ok(decodeEntities(read(file)).includes(`id="${anchor}"`), `Help ${where}: missing anchor ${target}`);
  }
  for (const name of ['home', ...Object.keys(book.topics), ...Object.values(book.articles).map((a) => a.slug)]) {
    assert.ok(existsSync(join(ROOT, `public/docs/help/share/${name}.png`)), `Help: missing share card ${name}.png`);
  }
  assert.equal(read(join(ROOT, 'src/generated/help-guides.json')), generateHelpGuides(), 'src/generated/help-guides.json is stale; run npm run gen:llms');
  return keys.length;
}

// Mirror of BLOG_DESCRIPTION in src/lib/blog.ts.
const BLOG_DESCRIPTION = 'Essays, launches, and guides from the team building Affitor — affiliate infrastructure for the agent era.';

/**
 * affitor.com/blog and its twin /blog.md (CORE-690 follow-up, 13/11/2026): one line per post, newest first and then
 * by slug, so same-day posts keep one order on the page, in its JSON-LD and in the twin. Dated by the newest post.
 * Mirror of blogIndex() and sortedPosts() in src/lib/blog.ts and src/lib/agent-md.ts.
 */
function blogIndexInventory(posts) {
  const listed = [...posts].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const updated = posts.map((post) => post.updated).sort().at(-1);
  const lines = listed.map((post) => `- ${post.date} · ${post.category} · [${post.title}](${post.url}): ${post.description}`);
  return {
    id: 'blog', type: 'blog', url: `${ORIGIN}/blog`, updated, sourceDate: updated, listed,
    body: `# Affitor Blog\n\n> ${BLOG_DESCRIPTION}\n\n## Posts\n\n${lines.join('\n')}\n`,
  };
}

const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
const text = (node) => node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(text).join('');
const find = (node, tag) => [
  ...(node.tagName === tag ? [node] : []),
  ...(node.childNodes ?? []).flatMap((child) => find(child, tag)),
];

/** Keep search snippets separate from the visible title and one dated byline. */
function checkBlogMeta(posts) {
  for (const post of posts) {
    const route = `/${post.id}`;
    const html = read(join(APP, `${post.id}.html`));
    const metas = [...html.matchAll(/<meta\b[^>]*\bname="description"[^>]*>/g)].map((m) => m[0]);
    assert.equal(metas.length, 1, `${route}: expected one meta description`);
    const content = decodeEntities(metas[0].match(/\bcontent="([^"]*)"/)[1]);
    const expected = post.metaDescription ?? post.description;
    assert.equal(content, expected, `${route}: meta description`);
    if (post.metaDescription !== undefined) assert.ok(post.metaDescription.length <= 160, `${route}: metaDescription over 160`);

    const headers = find(parseHtml(html), 'header').filter((node) => attr(node, 'class')?.split(/\s+/).includes('blog-mast'));
    assert.equal(headers.length, 1, `${route}: expected one masthead`);
    const children = headers[0].childNodes.filter((node) => node.tagName);
    assert.deepEqual(children.map((node) => node.tagName), ['h1', 'div'], `${route}: title and byline only`);
    assert.equal(text(children[0]), post.title, `${route}: post title`);
    const times = find(children[1], 'time');
    assert.deepEqual(times.map((node) => attr(node, 'datetime')), [post.updated], `${route}: single byline date`);
    const date = post.dateStyle === 'year' ? post.updated.slice(0, 4) : new Date(post.updated).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
    });
    const names = post.authors.map((name) => name.replace(/, Founder$/, '')).join(', ');
    assert.equal(text(children[1]), `${names} · ${post.hasUpdate ? 'Updated ' : ''}${date}`, `${route}: byline`);
  }
  return posts.filter((post) => post.metaDescription !== undefined).length;
}

/** The built /blog page: the twin link, and one CollectionPage whose ItemList is the twin's list, in order. */
function checkBlogIndexHtml(index) {
  const html = read(join(APP, 'blog.html'));
  const links = [...html.matchAll(/<link\b[^>]*>/g)].map((match) => match[0])
    .filter((tag) => /\brel="alternate"/.test(tag) && /\btype="text\/markdown"/.test(tag));
  assert.equal(links.length, 1, '/blog: expected one text/markdown alternate link');
  assert.equal(new URL(decodeEntities(links[0].match(/\bhref="([^"]*)"/)[1]), ORIGIN).href, `${ORIGIN}/blog.md`, '/blog: twin link');
  const schemas = [...html.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map((match) => JSON.parse(match[1])).filter((schema) => schema['@type'] === 'CollectionPage');
  assert.equal(schemas.length, 1, '/blog: expected one CollectionPage');
  const [schema] = schemas;
  assert.equal(schema['@id'], index.url, '/blog: CollectionPage @id');
  assert.equal(schema.description, BLOG_DESCRIPTION, '/blog: CollectionPage description');
  assert.equal(schema.mainEntity?.['@type'], 'ItemList', '/blog: CollectionPage mainEntity');
  assert.equal(schema.mainEntity.numberOfItems, index.listed.length, '/blog: ItemList size');
  assert.deepEqual(
    schema.mainEntity.itemListElement.map((item) => [item.position, item.url, item.name]),
    index.listed.map((post, i) => [i + 1, post.url, post.title]),
    '/blog: ItemList differs from the twin list',
  );
}

/**
 * affitor.com/changelog: the index twin (/changelog.md) and one twin per entry. Also the
 * authoring rules the build cannot see: no admonitions, no em dash, every <Media> and banner
 * file present in both themes, no media placeholder left.
 */
function changelogInventory() {
  const dir = join(ROOT, 'content/changelog');
  const SUB = 'New features, improvements and fixes in Affitor.';
  const TYPES = ['feature', 'digest', 'breaking', 'deprecation', 'security', 'pricing'];
  const variant = (src, theme) => src.replace(/(\.[a-z0-9]+)$/i, `-${theme}$1`);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = (d) => { const [y, m, n] = d.split('-').map(Number); return `${MONTHS[m - 1]} ${n}, ${y}`; };
  // Mirror of preamble() in src/lib/changelog.ts: what the entry page shows above the body.
  const preamble = (e) => {
    const parts = [];
    if (e.action) parts.push(`**Action required${e.action.by ? ` by ${day(e.action.by)}` : ''}.** ${e.action.who[0].toUpperCase()}${e.action.who.slice(1)}: ${e.action.what}`);
    if (e.deprecations?.length) {
      parts.push(['| What | Replacement | Sunset |', '| --- | --- | --- |', ...e.deprecations.map((d) => `| ${d.what} | ${d.replacement} | ${day(d.sunset)} |`)].join('\n'));
    }
    return parts.length ? `${parts.join('\n\n')}\n\n` : '';
  };
  // Mirror of entryMedia() and aiContext() in src/lib/changelog.ts: the media files that exist,
  // and the "Context for AI" section that ends the twin of an entry with `context`.
  const published = (path) => (existsSync(join(ROOT, 'public', path)) ? `${ORIGIN}${path}` : undefined);
  const some = (files) => {
    const kept = Object.fromEntries(Object.entries(files).filter(([, v]) => v));
    return Object.keys(kept).length ? kept : undefined;
  };
  const entryMedia = (e, body) => {
    const dir = `/docs/changelog/${originalSlug(e.slug)}`;
    const banner = e.banner ? (some({ light: published(`${dir}/banner-light.png`), dark: published(`${dir}/banner-dark.png`) }) ?? null) : null;
    const images = [];
    const videos = [];
    for (const m of body.matchAll(/<Media\s+([^>]*?)\/>|!\[([^\]]*)\]\((\/[^)\s]+)\)/g)) {
      if (m[3]) {
        const src = published(m[3]);
        if (src) images.push({ src, alt: m[2] });
        continue;
      }
      const a = Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map((x) => [x[1], x[2]]));
      const [, base, ext] = a.src.match(/^(.*)(\.[a-z0-9]+)$/i) ?? [];
      if (ext === '.mp4') {
        const poster = some({ light: published(`${base}-light.poster.png`), dark: published(`${base}-dark.poster.png`) });
        const steps = published(`${base}.steps.json`);
        videos.push({ ...some({ light: published(`${base}-light.mp4`), dark: published(`${base}-dark.mp4`) }), ...(poster && { poster }), ...(steps && { steps }), alt: a.alt });
      } else {
        images.push({ ...some({ light: published(`${base}-light${ext}`), dark: published(`${base}-dark${ext}`), raw: published(`${base}-raw.png`) }), alt: a.alt });
      }
    }
    return { banner, images, videos };
  };
  const mediaLine = (kind, { alt, ...files }) => {
    const urls = Object.entries(files).flatMap(([k, v]) => (typeof v === 'string' ? [`${k} ${v}`] : Object.entries(v).map(([t, u]) => `${k} ${t} ${u}`)));
    return `- ${kind}${alt ? ` (${alt})` : ''}: ${urls.join(', ')}`;
  };
  const aiContext = (e, media) => {
    const c = e.context;
    if (!c) return '';
    const list = (items) => items.map((s) => `- ${s}`).join('\n');
    const lines = [...(media.banner ? [mediaLine('Banner', media.banner)] : []), ...media.images.map((i) => mediaLine('Image', i)), ...media.videos.map((v) => mediaLine('Video', v))];
    const parts = [
      `Shared context for every entry (brand, facts, what never to say): ${ORIGIN}/changelog/context.md`,
      ...(c.facts?.length ? [`### Facts\n\n${list(c.facts)}`] : []),
      ...(c.ui?.length ? [`### UI labels\n\n${list(c.ui.map((label) => `\`${label}\``))}`] : []),
      ...(c.avoid?.length ? [`### Avoid\n\n${list(c.avoid)}`] : []),
      ...(c.cta ? [`### CTA\n\n[${c.cta.label}](${c.cta.url})`] : []),
      `### Media\n\n${lines.length ? lines.join('\n') : 'None.'}`,
    ];
    return `\n\n## Context for AI\n\n${parts.join('\n\n')}`;
  };
  // The collection reads *.mdx only: anything else here would silently not be an entry.
  for (const name of readdirSync(dir)) {
    assert.ok(name.endsWith('.mdx') || name === '_context.md', `content/changelog/${name}: entries are .mdx files; only _context.md sits beside them`);
  }
  const entries = walk(dir).filter((file) => file.endsWith('.mdx')).map((file) => {
    const data = document(file);
    const slug = relative(dir, file).replace(/\.mdx$/, '');
    const where = `content/changelog/${slug}.mdx`;
    assert.notEqual(slug, 'context', `${where}: the slug context is /changelog/context.md (the AI context pack)`);
    assert.equal(typeof data.date, 'string', `${where}: missing date`);
    assert.match(data.date, ISO_DAY, `${where}: date must be YYYY-MM-DD`);
    assert.ok(TYPES.includes(data.type), `${where}: unknown type ${data.type}`);
    assert.ok(Array.isArray(data.audience) && data.audience.length, `${where}: audience is required`);
    assert.equal(typeof data.description, 'string', `${where}: description is required`);
    // Early, readable failure; the entry page also throws on any Callout the parser emits.
    assert.equal(data.raw.includes(':::'), false, `${where}: admonitions (:::) are not allowed in the changelog`);
    assert.doesNotMatch(data.raw, /<Callout\b/, `${where}: <Callout> is not allowed in the changelog`);
    assert.equal(data.raw.includes('\u2014'), false, `${where}: em dash in a changelog entry`);
    assert.doesNotMatch(data.raw, /<Media\b[^>]*\btodo=/, `${where}: media placeholder left`);
    const media = [...data.raw.matchAll(/<Media\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
    if (data.banner) media.push(`/docs/changelog/${originalSlug(slug)}/banner.png`);
    for (const src of media) {
      for (const theme of ['light', 'dark']) {
        const file = variant(src, theme);
        assert.ok(existsSync(join(ROOT, 'public', file)), `${where}: public${file} is missing`);
        if (src.endsWith('.mp4')) {
          const poster = file.replace(/\.mp4$/, '.poster.png');
          assert.ok(existsSync(join(ROOT, 'public', poster)), `${where}: public${poster} is missing`);
        }
      }
    }
    const body = data.raw.replace(FRONTMATTER, '');
    const e = { ...data, slug, body, surfaces: data.surfaces ?? [], url: `${ORIGIN}/changelog/${slug}` };
    const href = body.match(/^Learn more:?\s*\[[^\]]*\]\(([^)\s]+)\)/im)?.[1];
    e.learnMore = href ? (href.startsWith('/') ? `${ORIGIN}${href}` : href) : (data.context?.cta?.url ?? null);
    e.media = entryMedia(e, body);
    return e;
  }).sort((a, b) => b.date.localeCompare(a.date) || originalSlug(a.slug).localeCompare(originalSlug(b.slug)));
  assert.ok(entries.length, 'Changelog source is empty');

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
  const open = entries.flatMap((e) => (e.deprecations ?? []).filter((d) => d.sunset >= today)
    .map((d) => `- ${d.what} → ${d.replacement}, sunset ${d.sunset}: [${e.title}](${e.url})`));
  const lines = entries.map((e) => {
    const tags = [e.date, e.type, e.audience.join(', '), ...(e.surfaces.length ? [e.surfaces.join(', ')] : [])];
    return `- ${tags.join(' · ')} · [${e.title}](${e.url}): ${e.description}`;
  });
  const index = `# Affitor Changelog\n\n> ${SUB}\n\n${open.length ? `## Open deprecations\n\n${open.join('\n')}\n\n` : ''}## Entries\n\n${lines.join('\n')}\n`;
  return [
    { id: 'changelog', type: 'changelog', url: `${ORIGIN}/changelog`, updated: entries[0].date, sourceDate: entries[0].date, body: index },
    ...entries.map((e) => ({
      id: `changelog/${e.slug}`, type: 'changelog', url: e.url,
      updated: e.date, sourceDate: e.date, entry: e,
      body: markdown({ ...e, raw: `${preamble(e)}${e.body.trimEnd()}${aiContext(e, e.media)}` }, e.slug),
    })),
  ];
}

/**
 * /changelog/context.md is content/changelog/_context.md as is, and /changelog.json carries every
 * entry newest first with its source fields, the media files that exist, and the brand kit and
 * "Never say" rules of the context pack.
 */
function checkChangelogData(entries, artifact) {
  const pack = read(join(ROOT, 'content/changelog/_context.md'));
  assert.equal(artifact('/changelog/context.md', 'text/markdown'), pack, '/changelog/context.md differs from content/changelog/_context.md');
  const rss = artifact('/changelog/rss.xml', 'application/rss+xml');
  const items = [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((match) => match[1]);
  assert.equal(items.length, entries.length, 'RSS must include every changelog entry');
  entries.forEach((entry, i) => {
    const guid = `${ORIGIN}/changelog/${originalSlug(entry.slug)}`;
    assert.ok(items[i].includes(`<link>${entry.url}</link>`), `RSS link for ${entry.slug}`);
    assert.ok(items[i].includes(`<guid isPermaLink="true">${guid}</guid>`), `RSS GUID for ${entry.slug}`);
  });
  const feed = JSON.parse(artifact('/changelog.json', 'application/json'));
  assert.match(feed.generated_at, /^\d{4}-\d{2}-\d{2}T/, '/changelog.json: generated_at');
  assert.equal(feed.global.context_url, `${ORIGIN}/changelog/context.md`, '/changelog.json: global.context_url');
  const never = (pack.split(/^## Never say\s*$/m)[1] ?? '').split(/^## /m)[0].match(/^- .+$/gm)?.map((l) => l.slice(2));
  assert.ok(never?.length, '_context.md: no Never say rules');
  assert.deepEqual(feed.global.rules, never, '/changelog.json: global.rules must be the Never say lines');
  for (const [key, value] of [...Object.entries(feed.brand.logo), ...Object.entries(feed.brand.colors)]) {
    assert.ok(typeof value === 'string' && pack.includes(value), `/changelog.json: brand ${key} ${value} is not in _context.md`);
  }
  assert.deepEqual(Object.keys(feed.brand.logo).sort(), ['mark_png', 'mark_svg', 'wordmark_svg'], '/changelog.json: brand.logo keys');
  assert.deepEqual(Object.keys(feed.brand.colors).sort(), ['brand', 'ink', 'lines', 'muted', 'soft_bg', 'text'], '/changelog.json: brand.colors keys');
  assert.deepEqual(feed.entries.map((e) => e.slug), entries.map((e) => e.slug), '/changelog.json: entries must be every changelog entry, newest first');
  feed.entries.forEach((got, i) => {
    const e = entries[i];
    const { points, ...rest } = got;
    assert.deepEqual(rest, {
      slug: e.slug, url: e.url, date: e.date, type: e.type, audience: e.audience, surfaces: e.surfaces,
      title: e.title, description: e.description, learn_more: e.learnMore, media: e.media, context: e.context ?? null,
    }, `/changelog.json ${e.slug}`);
    assert.ok(Array.isArray(points) && points.every((p) => typeof p === 'string' && p.trim()), `/changelog.json ${e.slug}: points must be non-empty strings`);
    if (e.points) assert.deepEqual(points, e.points, `/changelog.json ${e.slug}: points must be the points frontmatter`);
    if (e.type === 'digest') assert.ok(points.length, `/changelog.json ${e.slug}: a digest's points are its bullets`);
  });
  return feed.entries.length;
}

function decodeEntities(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(Number(entity.slice(1)));
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[entity];
  });
}

function checkHtml(page, route) {
  const html = read(join(APP, `${route === '/' ? 'index' : route.slice(1)}.html`));
  const articles = [...html.matchAll(/<article\b[^>]*\bdata-page-id="([^"]*)"[^>]*>/g)];
  assert.equal(articles.length, 1, `${route}: expected one article with data-page-id`);
  assert.equal(decodeEntities(articles[0][1]), page.articleId, `${route}: article id`);
  const canonical = [...html.matchAll(/<link\b(?=[^>]*\brel="canonical")[^>]*\bhref="([^"]+)"[^>]*>/g)];
  assert.deepEqual(canonical.map((m) => decodeEntities(m[1])), [page.url], `${route}: self-canonical`);
  assert.doesNotMatch(html, /<meta\b(?=[^>]*\bname="robots")[^>]*\bcontent="[^"]*noindex/i, `${route}: noindex`);
  const schemas = [...html.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map((match) => JSON.parse(match[1])).filter((schema) => schema['@type'] === 'TechArticle');
  assert.equal(schemas.length, 1, `${route}: expected one TechArticle`);
  const schema = schemas[0];
  for (const [key, expected] of Object.entries({
    '@context': 'https://schema.org', '@id': page.url, identifier: page.id,
    headline: page.title, description: page.description, dateModified: page.updated,
  })) {
    assert.equal(typeof schema[key], 'string', `${route}: missing TechArticle ${key}`);
    assert.equal(schema[key], expected, `${route}: TechArticle ${key}`);
  }
}

// Check the prerendered role links, active section, sidebar order, breadcrumbs and neighbours for every doc.
function checkNav() {
  const { groups } = json(join(ROOT, 'content/docs/meta.json'));
  const all = groups.flatMap((group) => group.sections.flatMap((section) => section.items));
  const contact = '/docs/help/contact'; // Linked from More resources, not duplicated in the sidebar.
  const help = '/docs/help'; // Linked under the roles, not duplicated in the sidebar.
  const sidebar = all.map((item) => item.url).filter((url) => url !== contact && url !== help);
  const roles = [
    ['Docs', '/docs'], ['Brand', '/docs#run-a-program'],
    ['Partner', '/docs#earn-as-a-partner'], ['Developer', '/docs#connect-your-product'],
  ];
  const hrefs = (links) => links.map((node) => attr(node, 'href'));
  for (const group of groups) {
    const articles = group.sections.flatMap((s) => s.items).map((item) => item.url).filter((url) => url !== '/docs');
    for (const section of group.sections) {
      for (const { url } of section.items) {
        const doc = parseHtml(read(join(APP, `${url.slice(1)}.html`)));
        const navs = find(doc, 'nav');
        const nav = (label) => {
          const match = navs.filter((n) => attr(n, 'aria-label') === label);
          assert.equal(match.length, 1, `${url}: expected one ${label} nav`);
          return match[0];
        };
        const links = find(nav('Browse by role'), 'a');
        const [role, target] = roles.find(([label]) => label + 's' === group.title) ?? roles[0];
        assert.deepEqual(links.map((n) => [text(n), attr(n, 'href')]), [...roles, ['Help', help]], `${url}: docs roles`);
        assert.deepEqual(links.filter((n) => attr(n, 'aria-current') === 'true').map(text), [url === help || url === contact ? 'Help' : role], `${url}: active role`);
        const resources = hrefs(find(nav('More resources'), 'a'));
        assert.ok(resources.includes(contact), `${url}: link contact from More resources`);
        const side = nav('Docs sidebar');
        const items = find(side, 'a');
        assert.deepEqual(hrefs(items), sidebar, `${url}: sidebar links must match the group order`);
        assert.deepEqual(hrefs(items.filter((n) => attr(n, 'aria-current') === 'page')), url === contact || url === help ? [] : [url], `${url}: active sidebar link`);
        const opened = find(side, 'details').filter((n) => attr(n, 'open') !== undefined);
        assert.deepEqual(opened.map((n) => text(find(n, 'summary')[0])), section.title ? [section.title] : [], `${url}: expand only the current section`);
        if (url === '/docs') {
          const sections = find(doc, 'section').map((n) => attr(n, 'id'));
          for (const [, href] of roles.slice(1)) {
            assert.ok(sections.includes(href.split('#')[1]), `${href}: missing role section`);
          }
          const homeLinks = find(doc, 'a');
          const cards = (name) => homeLinks.filter((n) => attr(n, 'class')?.split(/\s+/).includes(name));
          for (const [name, count] of [['popular-card', 4], ['explore-card', 12]]) {
            const destinations = hrefs(cards(name));
            assert.equal(destinations.length, count, `${name}: number of cards`);
            assert.equal(new Set(destinations).size, count, `${name}: duplicated target`);
            for (const target of destinations) assert.ok(all.some((item) => item.url === target.split('#')[0]), `${name}: unknown page ${target}`);
          }
          continue;
        }
        const crumbs = hrefs(find(nav('Breadcrumb'), 'a'));
        const trail = url === contact ? ['/docs', help] : ['/docs'];
        if (target !== '/docs') trail.push(target);
        if (section.title) trail.push(target + '/' + encodeURIComponent(section.title));
        assert.deepEqual(crumbs, trail, `${url}: breadcrumb must link home, role and section`);
        const current = find(nav('Breadcrumb'), 'span').filter((n) => attr(n, 'aria-current') === 'page');
        assert.deepEqual(current.map(text), [url === help ? 'Help' : text(find(doc, 'h1')[0])], `${url}: breadcrumb must name the current page`);
        if (url === help) {
          assert.equal(find(nav('Help topics'), 'a').length, 8, `${url}: topic cards`);
          assert.equal(find(doc, 'input').filter((n) => attr(n, 'id') === 'help-search').length, 1, `${url}: search field`);
          continue;
        }
        const index = articles.indexOf(url);
        const expected = [articles[index - 1], articles[index + 1]].filter(Boolean);
        assert.deepEqual(hrefs(find(nav('Previous and next pages'), 'a')), expected, `${url}: previous/next must stay in ${group.title}`);
      }
    }
  }
  return all.length;
}

/**
 * Public claims the docs once stated and the code no longer does (scripts/retired-claims.json).
 * Each pattern is a case-insensitive regex matched line by line over the docs pages, Help articles, blog posts,
 * skill.md and openapi.yaml; a hit fails unless its file is in the entry's `allow`. Changelog
 * entries are history and are not read. A PR that retires a claim adds its old wording here.
 */
function checkRetiredClaims() {
  const claims = json(join(ROOT, 'scripts/retired-claims.json'));
  const files = [
    ...walk(join(ROOT, 'content/docs')).filter((file) => /\.mdx?$/.test(file)),
    ...walk(join(ROOT, 'content/blog')).filter((file) => /\.mdx?$/.test(file)),
    HELP_BOOK,
    join(ROOT, 'public/docs/skill.md'),
    join(ROOT, 'public/docs/openapi.yaml'),
  ].map((file) => ({ path: relative(ROOT, file), lines: read(file).split('\n') }));
  const hits = [];
  for (const { pattern, why, since, allow = [] } of claims) {
    assert.ok(typeof why === 'string' && why && ISO_DAY.test(since ?? ''), `scripts/retired-claims.json ${pattern}: needs why and since (YYYY-MM-DD)`);
    const re = new RegExp(pattern, 'i');
    for (const { path, lines } of files) {
      if (allow.includes(path)) continue;
      lines.forEach((line, i) => {
        const match = line.match(re);
        if (match) hits.push(`  ${path}:${i + 1}: "${match[0]}": ${why}`);
      });
    }
  }
  assert.ok(!hits.length, `retired claims still in the docs (scripts/retired-claims.json). Reword each line, or add its path to that entry's allow if the sentence is true in context:\n${hits.join('\n')}`);
  return { claims: claims.length, files: files.length };
}

/** openapi.yaml must parse: nothing else reads it at build, so a YAML slip ships silently (19/10: an unquoted `: `). */
function checkOpenApi() {
  const spec = load(read(join(ROOT, 'public/docs/openapi.yaml')), { schema: JSON_SCHEMA });
  assert.ok(spec?.openapi && spec.paths && Object.keys(spec.paths).length, 'public/docs/openapi.yaml: no openapi version or paths');
  // /docs/openapi.json is built from it (src/app/docs/openapi.json/route.ts): same document.
  const built = join(ROOT, '.next/server/app/docs/openapi.json.body');
  assert.deepEqual(JSON.parse(read(built)), spec, `${relative(ROOT, built)} differs from openapi.yaml`);
  return Object.keys(spec.paths).length;
}

function main() {
  const retired = checkRetiredClaims();
  const contract = checkTrackingContract(ROOT);
  console.log(`PASS tracking contract: ${contract.statements} window statements, ${contract.pins} pinned statements, ${contract.examples} sale examples carry their idempotency key; ${contract.checked} contract rules checked in the docs, ${contract.outside} outside the docs`);
  const openApiPaths = checkOpenApi();
  const pages = inventory();
  const separateMeta = checkBlogMeta(pages.filter((page) => page.type === 'blog' && page.id.startsWith('blog/')));
  console.log(`PASS blog meta: ${separateMeta} posts carry their own search snippet; all mastheads have one dated byline`);
  const ids = pages.map((page) => page.id);
  assert.equal(new Set(ids).size, ids.length, 'Duplicate source page ids');
  const manifest = json(join(ROOT, '.next/prerender-manifest.json'));
  const twinRoutes = Object.keys(manifest.routes).filter((route) => route.startsWith('/llms.md/'));
  assert.deepEqual(twinRoutes.sort(), ids.map((id) => `/llms.md/${id}`).sort(), 'Prerendered twin inventory differs from source');

  function artifact(route, contentType) {
    const record = manifest.routes[route];
    assert.ok(record, `${route}: missing prerender manifest entry`);
    assert.equal(record.initialStatus ?? 200, 200, `${route}: manifest status`);
    const meta = json(join(APP, `${route.slice(1)}.meta`));
    assert.equal(meta.status, 200, `${route}: artifact status`);
    assert.equal(meta.headers['content-type']?.split(';')[0], contentType, `${route}: content type`);
    return read(join(APP, `${route.slice(1)}.body`));
  }

  const sitemap = artifact('/sitemap.xml', 'application/xml');
  const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => {
    const loc = [...match[1].matchAll(/<loc>([\s\S]*?)<\/loc>/g)];
    const lastmod = [...match[1].matchAll(/<lastmod>([\s\S]*?)<\/lastmod>/g)];
    assert.equal(loc.length, 1, 'Sitemap entry must have one loc');
    assert.ok(lastmod.length <= 1, 'Sitemap entry must have at most one lastmod');
    return {
      url: decodeEntities(loc[0][1]),
      lastmod: lastmod.length ? lastmod[0][1] : undefined,
    };
  });
  const expectedUrls = pages.flatMap((page) => [page.url, markdownUrl(page)]);
  // The blog index is a page with a twin since 13/11/2026 (CORE-690 follow-up), dated by the newest post.
  expectedUrls.push(`${SITE}/llms.txt`, `${SITE}/llms-full.txt`);
  assert.deepEqual(entries.map((entry) => entry.url).sort(), expectedUrls.sort(), 'Sitemap URL inventory differs from source');
  const dates = new Map(entries.map((entry) => [entry.url, entry.lastmod]));
  const datedPages = pages.filter((page) => page.updated);
  const latest = datedPages.map((page) => page.updated).sort().at(-1);
  for (const name of ['llms.txt', 'llms-full.txt']) {
    assert.equal(dates.get(`${SITE}/${name}`), latest, `${name}: sitemap date`);
  }
  const latestPost = pages.filter((page) => page.type === 'blog').map((page) => page.updated).sort().at(-1);
  assert.ok(latestPost, 'no blog post dates');
  assert.equal(dates.get(`${ORIGIN}/blog`), latestPost, '/blog: sitemap date must be the newest post date');

  // Reject file-mtime / build-time ISO timestamps anywhere a content date appears.
  const BUILD_TIME = /^\d{4}-\d{2}-\d{2}T/;
  for (const entry of entries) {
    if (entry.lastmod) {
      assert.match(entry.lastmod, ISO_DAY, `${entry.url}: lastmod must be a real YYYY-MM-DD date`);
      assert.doesNotMatch(entry.lastmod, BUILD_TIME, `${entry.url}: lastmod must not be build/mtime ISO`);
    }
  }

  let corpus = artifact('/docs/llms-full.txt', 'text/plain');
  for (const page of pages) {
    const twin = artifact(`/llms.md/${page.id}`, 'text/markdown');
    const header = twin.match(FRONTMATTER);
    assert.ok(header, `${page.id}: missing twin frontmatter`);
    const metadata = load(header[1], { schema: JSON_SCHEMA });
    const htmlLastmod = dates.get(page.url);
    const mdLastmod = dates.get(markdownUrl(page));

    assert.equal(typeof page.sourceDate, 'string', `${page.id}: missing source frontmatter date`);
    assert.equal(metadata.updated, page.sourceDate, `${page.id}: twin updated must equal source frontmatter`);
    assert.equal(htmlLastmod, page.sourceDate, `${page.id}: sitemap lastmod must equal source frontmatter`);
    assert.equal(mdLastmod, page.sourceDate, `${page.id}: .md sitemap lastmod must equal source frontmatter`);
    assert.equal(metadata.updated, htmlLastmod, `${page.id}: twin updated must equal sitemap lastmod`);
    assert.deepEqual(
      metadata,
      { id: page.id, type: page.type, url: page.url, ...(page.kind ? { kind: page.kind } : {}), updated: page.sourceDate },
      `${page.id}: twin metadata`,
    );
    assert.match(metadata.updated, ISO_DAY, `${page.id}: updated must be YYYY-MM-DD`);
    assert.doesNotMatch(metadata.updated, BUILD_TIME, `${page.id}: updated must not be build/mtime ISO`);

    assert.equal(twin.slice(header[0].length), page.body, `${page.id}: twin differs from original source body`);
    const position = corpus.indexOf(twin);
    assert.ok(position >= 0, `${page.id}: complete twin missing from llms-full.txt`);
    assert.equal(corpus.indexOf(twin, position + twin.length), -1, `${page.id}: duplicate twin in llms-full.txt`);
    corpus = corpus.slice(0, position) + corpus.slice(position + twin.length);
    if (page.type === 'doc') checkHtml(page, new URL(page.url).pathname);
    if (page.entry) {
      const html = read(join(APP, `${page.id}.html`));
      for (const [, id] of html.matchAll(/\sid="([^"]+)"/g)) {
        assert.doesNotMatch(id, /\s/, `${page.id}: spaces in HTML id ${id} break ARIA references`);
      }
    }
    if (page.id === 'blog') checkBlogIndexHtml(page);
    console.log(`PASS ${page.id}: twin, source body, sitemap dates, full corpus${page.type === 'doc' ? ', HTML and canonical' : page.id === 'blog' ? ', twin link and CollectionPage' : ''}`);
  }
  assert.match(corpus, /^\n*$/, 'llms-full.txt contains unexpected content or extra pages');

  const llms = read(join(ROOT, 'public/docs/llms.txt'));
  assert.equal(llms, generateLlms(), 'public/docs/llms.txt is stale; run npm run gen:llms');
  // The pages the middleware negotiates `Accept: text/markdown` for: exactly the pages with a twin.
  const twins = read(join(ROOT, 'src/generated/markdown-twins.json'));
  assert.equal(twins, generateTwins(), 'src/generated/markdown-twins.json is stale; run npm run gen:llms');
  assert.deepEqual(JSON.parse(twins), pages.map((page) => new URL(page.url).pathname).sort(), 'markdown-twins.json differs from the twin inventory');
  assert.ok(Buffer.byteLength(llms) < 12000, 'public/docs/llms.txt must be under 12000 bytes');
  assert.equal(llms.includes('docs.affitor.com'), false, 'llms.txt must link affitor.com/docs, not docs.affitor.com');
  const lines = llms.split('## Get started\n')[1]?.split('## Blog and changelog\n')[0];
  assert.ok(lines, 'llms.txt must list the docs groups');
  const urls = [...lines.matchAll(/\]\((https:\/\/affitor\.com\/docs\/[^\s)]+\.md)\)/g)].map((m) => m[1]);
  assert.deepEqual(urls.sort(), pages.filter((page) => page.type === 'doc').map(markdownUrl).sort(), 'llms.txt must include every docs twin once in its groups');
  for (const match of llms.matchAll(/\]\(https:\/\/affitor\.com\/docs\/([^\s)]+)\.md\)/g)) {
    if (match[1] === 'skill') continue;
    assert.ok(ids.includes(match[1]), `llms.txt links unknown twin ${match[1]}`);
  }
  const robots = read(join(ROOT, 'public/robots.txt'));
  const middleware = read(join(ROOT, 'src/middleware.ts'));
  const botPattern = middleware.match(/const AI_BOTS\s*=\s*\/([^/]+)\/i/);
  assert.ok(botPattern, 'Cannot read middleware AI_BOTS');
  for (const bot of ['*', ...botPattern[1].split('|'), 'ChatGPT-User']) {
    assert.ok(robots.split(/\r?\n\s*\r?\n/).some((block) => {
      const lines = block.split(/\r?\n/);
      return lines.includes(`User-agent: ${bot}`) && lines.includes('Allow: /');
    }), `robots.txt missing Allow block for ${bot}`);
  }
  for (const line of [
    `Sitemap: ${ORIGIN}/sitemap.xml`, `Llms-Txt: ${SITE}/llms.txt`, `Llms-Full-Txt: ${SITE}/llms-full.txt`,
  ]) assert.ok(robots.split(/\r?\n/).includes(line), `robots.txt missing ${line}`);

  // Ensure the renderer no longer imports file mtime for content dates.
  const agentMd = read(join(ROOT, 'src/lib/agent-md.ts'));
  assert.equal(agentMd.includes('statSync'), false, 'agent-md.ts must not use statSync for content dates');
  assert.equal(agentMd.includes('mtime'), false, 'agent-md.ts must not use mtime for content dates');

  const assets = checkContentAssets(pages);
  const feedEntries = checkChangelogData(pages.filter((page) => page.entry).map((page) => page.entry), artifact);
  const navPages = checkNav();
  const helpArticles = checkHelp(json(join(ROOT, 'content/docs/meta.json')).media);

  console.log(`PASS content assets: ${assets} file references reachable (present in public/ and not swallowed by a redirect).`);
  console.log(`PASS docs nav: ${navPages} pages match the sidebar, role links, active section, previous and next links, home cards and breadcrumbs.`);
  console.log(`PASS help: ${helpArticles} articles; topics, related articles, guide links and anchors, images, share cards and search index.`);
  console.log(`PASS openapi.yaml: parses, ${openApiPaths} paths; /docs/openapi.json is the same document.`);
  console.log(`PASS retired claims: ${retired.claims} patterns, 0 hits in ${retired.files} files (docs pages, Help articles, blog posts, skill.md, openapi.yaml).`);
  console.log(`PASS changelog data: /changelog.json has ${feedEntries} entries newest first matching the source; /changelog/context.md is _context.md.`);
  console.log(`PASS agent surface: ${pages.length} pages, ${entries.length} sitemap URLs, ${datedPages.length} dated pages, ${Buffer.byteLength(llms)} llms.txt bytes; source parity, metadata, HTML, full corpus, freshness, and robots verified.`);
}

/**
 * Every absolute file reference in content (screenshots, downloads) must actually be
 * served. Two ways it can fail, and both happened:
 *   1. the file is not in public/ at that path;
 *   2. a redirect eats the path before the static handler sees it.
 * (2) is what broke all six brand screenshots: `/docs/:path*` -> `/:path*` turned
 * /docs/brand/dashboard.png into /brand/dashboard.png, which is a 404. Assets live
 * under public/docs, so the prefix is real for them and must not be stripped.
 */
function checkContentAssets(pages) {
  const FILE_REF = /!?\[[^\]]*\]\((\/[^)\s]+\.[a-z0-9]{2,5})\)/gi;
  // Root-relative page links must point at a real page under /docs or /blog. Pages moved from the root to /docs (served at affitor.com/docs), so a bare
  // /brand/... link would resolve to the main app on affitor.com. A link to a renamed
  // page only redirects; it costs a hop and spreads the old path, so it fails too.
  const PAGE_LINK = /(?:\]\(|href:\s*['"]|href=['"])(\/[^)'"\s]*)/g;
  const pageIds = new Set([...pages.map((page) => new URL(page.url).pathname), '/blog']);
  const refs = new Set();
  const redirects = json(join(ROOT, 'src/config/docs-redirects.json'));
  const media = json(join(ROOT, 'content/docs/meta.json')).media;
  for (const [name, image] of Object.entries(media)) {
    assert.ok(image.alt?.trim(), `${name}: missing image description`);
    for (const variant of [image.desktop, image.mobile]) {
      assert.ok(variant.width > 0 && variant.height > 0 && /\.(?:webp|png)$/.test(variant.src), `${name}: image dimensions or file type`);
      if (variant.src.endsWith('.png')) {
        const png = readFileSync(join(ROOT, 'public', variant.src));
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [variant.width, variant.height], `${name}: ${variant.src} size`);
      }
      refs.add(variant.src);
    }
  }
  for (const file of walk(join(ROOT, 'content'))) {
    if (!/\.mdx?$/.test(file) && !/\/meta\.json$/.test(file)) continue;
    const body = read(file);
    const path = relative(ROOT, file);
    const historical = /^content\/(?:blog|changelog)\//.test(path);
    for (const match of body.matchAll(FILE_REF)) refs.add(match[1]);
    for (const match of body.matchAll(PAGE_LINK)) {
      const target = match[1].split(/[?#]/)[0].replace(/(.)\/$/, '$1');
      if (/\.[a-z0-9]{2,5}$/i.test(target)) continue;
      // Keep published blog posts and release notes intact. Their old links must resolve in one hop.
      const destination = historical && redirects[target] ? redirects[target].split('#')[0] : target;
      assert.ok(pageIds.has(destination), `${path} links ${target}, which is not a page under /docs or /blog`);
    }
  }
  for (const file of ['public/docs/skill.md', 'public/docs/openapi.yaml']) {
    for (const [, target] of read(join(ROOT, file)).matchAll(/(\/docs\/[\w./-]+(?:#[\w-]+)?)/g)) {
      const [path, anchor] = target.split('#');
      if (/\.(?:md|yaml)$/.test(path)) {
        assert.ok(existsSync(join(ROOT, 'public', path)) || pageIds.has(path.slice(0, -3)), `${file}: unknown file ${path}`);
        continue;
      }
      assert.ok(pageIds.has(path), `${file}: stale docs link ${target}`);
      if (anchor) assert.ok(read(join(APP, `${path.slice(1)}.html`)).includes(`id="${anchor}"`), `${file}: missing anchor ${target}`);
    }
  }

  // Prefix redirects that rewrite a whole subtree, e.g. '/docs/:path*' -> prefix '/docs'.
  // A source carrying a regex guard (`:path(...)`) is deliberately narrowed, so it is
  // not treated as a blanket prefix — that guard is exactly the fix being pinned here.
  const config = read(join(ROOT, 'next.config.mjs'));
  const prefixes = [...config.matchAll(/source:\s*'(\/[^']*?)\/:path\*'/g)].map((m) => m[1]);

  for (const ref of refs) {
    const path = ref.split(/[?#]/)[0];
    assert.ok(
      existsSync(join(ROOT, 'public', path)),
      `content references ${path}, but public${path} does not exist`,
    );
    for (const prefix of prefixes) {
      assert.ok(
        path !== prefix && !path.startsWith(`${prefix}/`),
        `redirect '${prefix}/:path*' swallows the asset ${path}; exclude file paths from that rule`,
      );
    }
  }
  return refs.size;
}

try {
  main();
} catch (error) {
  console.error(`FAIL agent surface: ${error.message}`);
  process.exitCode = 1;
}
