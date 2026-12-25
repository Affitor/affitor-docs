#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { parse } from 'parse5';
import postcss from 'postcss';
import { remark } from 'remark';
import mdx from 'remark-mdx';
import { visit } from 'unist-util-visit';

const read = file => readFileSync(file, 'utf8');
const app = '.next/server/app';
const attr = (node, key) => node.attrs?.find(a => a.name === key)?.value;
const has = (node, name) => attr(node, 'class')?.split(/\s+/).includes(name);
function find(root, selector) {
  const nodes = [];
  function walk(node) {
    if (selector.startsWith('.') ? has(node, selector.slice(1)) : node.tagName === selector) nodes.push(node);
    node.childNodes?.forEach(walk);
  }
  walk(root);
  return nodes;
}

function one(root, selector, route) {
  const matches = find(root, selector);
  assert.equal(matches.length, 1, `${route}: expected one ${selector}`);
  return matches[0];
}

// Inspect authored JSX only. Examples in inline code and fenced blocks can show arbitrary styles.
const parser = remark().use(mdx);
for (const file of readdirSync('content', { recursive: true }).filter(f => f.endsWith('.mdx'))) {
  const source = read(`content/${file}`).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  visit(parser.parse(source), node => {
    if (node.type === 'mdxjsEsm') assert.doesNotMatch(node.value, /\.s?css['"]/, `${file}: use shared styles`);
    if (node.type !== 'mdxJsxFlowElement' && node.type !== 'mdxJsxTextElement') return;
    const styled = node.attributes.some(a => ['class', 'className', 'style'].includes(a.name));
    assert.ok(!styled && !['style', 'link'].includes(node.name), `${file}: use shared components for <${node.name}>`);
  });
}

// Check base rules in the stylesheets each page actually loads. Responsive overrides need visual review.
const styles = new Map();
function checkStyles(doc, route) {
  const paths = find(doc, 'link').filter(link => attr(link, 'rel') === 'stylesheet')
    .map(link => new URL(attr(link, 'href'), 'https://affitor.com').pathname)
    .filter(path => path.startsWith('/_next/static/'));
  const key = paths.join(' ');
  if (!styles.has(key)) {
    const values = new Map();
    for (const path of paths) {
      const css = postcss.parse(read(path.replace('/_next/', '.next/')));
      css.each(rule => {
        if (rule.type !== 'rule') return;
        for (const selector of rule.selectors) {
          rule.walkDecls(d => values.set(`${selector} ${d.prop}`, d.value));
        }
      });
    }
    styles.set(key, values);
  }
  return (selector, prop, value) => assert.equal(styles.get(key).get(`${selector} ${prop}`), value,
    `${route}: ${selector} needs ${prop}: ${value}`);
}

const home = parse(read(`${app}/docs.html`));
const guide = one(home, '.ad-home', '/docs');
const docsStyle = checkStyles(home, '/docs');
docsStyle('.ad-home .adh-cards', 'display', 'grid');
docsStyle('.ad-home .adh-cards', 'grid-template-columns', 'repeat(4,minmax(0,1fr))');
for (const type of ['popular-card', 'explore-card']) {
  const cards = find(guide, '.' + type);
  assert.ok(cards.length, `Missing Docs ${type}`);
  for (const card of cards) {
    const route = attr(card, 'href');
    const spot = one(one(card, '.adh-art', route), '.ad-spot', route);
    assert.equal(spot.tagName, 'svg', route);
    for (const [name, value] of Object.entries({ viewBox: '0 0 200 135', stroke: 'currentColor', 'stroke-width': '1.4', 'aria-hidden': 'true' })) {
      assert.equal(attr(spot, name), value, `${route}: spot ${name}`);
    }
    assert.ok(spot.childNodes.some(n => n.tagName), `${route}: empty spot`);
    const label = one(card, '.adh-label', route);
    one(label, 'strong', route);
    one(label, 'p', route);
  }
}

const feed = parse(read(`${app}/blog.html`));
checkStyles(feed, '/blog')('.blog-square', 'aspect-ratio', '1');
const cards = new Map(find(one(feed, '.blog-grid', '/blog'), 'a').map(a => [attr(a, 'href'), a]));
function cover(root, kind, route) {
  const art = one(root, '.blog-' + kind, route);
  const sources = find(art, 'img').map(img => attr(img, 'src'));
  assert.ok(sources.length, `${route}: empty ${kind}`);
  for (const src of sources) {
    assert.match(src, /^\/blog\/(covers|logos|marks)\/[\w.-]+$/, `${route}: use a Blog cover or logo`);
    const asset = statSync('public' + src, { throwIfNoEntry: false });
    assert.ok(asset?.isFile() && asset.size, `${route}: missing ${src}`);
  }
  if (has(art, 'blog-logos')) {
    for (const src of sources) assert.match(src, /^\/blog\/(logos|marks)\//, route);
    return sources;
  }
  assert.deepEqual(sources, [`/blog/covers/${route.split('/').pop()}-${kind}.svg`], `${route}: use a paired cover`);
  const svg = one(parse(read('public' + sources[0])), 'svg', route);
  const [, , width, height] = (attr(svg, 'viewBox') ?? '').trim().split(/\s+/).map(Number);
  assert.equal(width / height, kind === 'square' ? 1 : 8 / 3, `${route}: ${kind} proportions`);
  return [];
}

const timeline = one(parse(read(`${app}/changelog.html`)), '.cl-list', '/changelog');
assert.ok(find(timeline, '.cl-card').length, '/changelog: missing release cards');

// Ignore cached error pages created by local HTTP tests.
const { routes } = JSON.parse(read('.next/prerender-manifest.json'));
for (const [section, layout, reader, h1, prose] of [
  ['docs', '.ad .ad-article', '.ad .ad-article', '.ad .ad-article h1', '.ad .ad-prose'],
  ['changelog', '.cl-shell .cl .cl-entry', '.cl .cl-prose', '.cl-shell .cl h1', '.cl .cl-prose'],
  ['blog', '.blog-shell .blog-reader', '.blog-shell .blog-reader', '.blog-reader .blog-mast h1', '.blog-body'],
]) {
  const pages = Object.keys(routes).filter(path =>
    path.startsWith(`/${section}/`) && routes[path].srcRoute?.startsWith(`/${section}/[`));
  assert.ok(pages.length, `Missing ${section} pages. Run npm run build first.`);
  for (const route of pages) {
    const doc = parse(read(`${app}${route}.html`));
    const article = layout.split(' ').reduce((node, selector) => one(node, selector, route), doc);
    const body = prose.split(' ').at(-1);
    one(article, 'h1', route);
    assert.ok(find(article, body).length, `${route}: missing ${body}`);
    const style = checkStyles(doc, route);
    style(reader, 'font-size', '16px');
    style(reader, 'line-height', '1.6');
    style(h1, 'font-size', section === 'blog' ? '40px' : '32px');
    style(prose + ' h2', 'font-size', '24px');
    style(prose + ' h3', 'font-size', '20px');
    if (section === 'blog') {
      one(article, '.blog-mast', route);
      style('.blog-body', 'max-width', '720px');
      style('.blog-banner', 'aspect-ratio', '8/3');
      assert.ok(cards.has(route), `${route}: missing feed card`);
      assert.deepEqual(cover(cards.get(route), 'square', route), cover(article, 'banner', route), `${route}: use matching logos`);
    }
    if (section === 'changelog') {
      style('.cl-entry', 'max-width', '794px');
      one(article, '.cl-date', route);
      one(article, '.cl-lede', route);
      one(article, '.cl-tags', route);
    }
    if (section === 'docs') style('.ad-article', 'max-width', '650px');
  }
  console.log(`PASS publishing: ${pages.length} ${section} articles`);
}
