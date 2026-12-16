import type { Metadata } from 'next';
import type { ComponentProps, ComponentType } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { useMDXComponents } from '@/../mdx-components';
import { CodeBlockTab, CodeBlockTabs, CodeBlockTabsTrigger } from 'fumadocs-ui/components/codeblock';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { ZoomImage } from '@/components/changelog/viewer';
import { CopyLink } from '@/components/changelog/copy-link';
import { Media } from '@/components/changelog/media';
import { AdjacentUpdate, Chips, actionText, typeLabel } from '@/components/changelog/parts';
import { renderInlineMarkdown } from '@/components/mdx/inline-markdown';
import { CHANGELOG_URL, bannerSrc, capitalize, entrySlug, entryUrl, formatDay, leadMedia, plainText, sortedEntries, type Entry, type MdNode } from '@/lib/changelog';
import { source } from '@/lib/source';
import { SITE_URL, shareCard } from '@/lib/site';

// Fully static: an entry only changes with a deploy.
export const dynamicParams = false;

export function generateStaticParams() {
  return sortedEntries().map((entry) => ({ slug: entrySlug(entry) }));
}

/**
 * Admonitions (`:::warning`) and <Callout> are banned in the changelog: a warning renders as
 * a yellow box, and breaking changes use the neutral Action required block instead. The MDX
 * admonition plugin emits <Callout>, so failing here catches every syntax it accepts.
 */
function NoCallout(): never {
  throw new Error('Callouts and :::admonitions are not allowed in changelog entries; use the action frontmatter');
}

async function getEntry(params: Promise<{ slug: string }>) {
  const { slug } = await params;
  const all = sortedEntries();
  const i = all.findIndex((entry) => entrySlug(entry) === slug);
  if (i < 0) notFound();
  return { entry: all[i], slug, older: all[i + 1], newer: all[i - 1] };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { entry, slug } = await getEntry(params);
  const url = entryUrl(entry);
  const image = [entry.banner ? { url: `${SITE_URL}${bannerSrc(slug, 'light')}`, width: 1200, height: 630 } : shareCard(entry.title)];
  return {
    title: { absolute: `${entry.title} · Affitor` },
    description: entry.description,
    alternates: { canonical: url, types: { 'text/markdown': `/changelog/${slug}.md` } },
    openGraph: { title: entry.title, description: entry.description, type: 'article', url, publishedTime: entry.date, images: image },
    twitter: { card: 'summary_large_image', title: entry.title, description: entry.description, images: image.map((i) => i.url) },
  };
}

function jsonLd(entry: ReturnType<typeof sortedEntries>[number], slug: string) {
  const url = entryUrl(entry);
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TechArticle',
        '@id': url,
        headline: entry.title,
        description: entry.description,
        datePublished: entry.date,
        dateModified: entry.date,
        url,
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        publisher: { '@type': 'Organization', name: 'Affitor', url: SITE_URL },
        ...(entry.banner ? { image: `${SITE_URL}${bannerSrc(slug, 'light')}` } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Changelog', item: CHANGELOG_URL },
          { '@type': 'ListItem', position: 3, name: entry.title, item: url },
        ],
      },
    ],
  }).replace(/</g, '\\u003c');
}

/** Only surface documentation the published article already links to. */
async function relatedDocs(entry: Entry) {
  const docs = new Map<string, string>();
  function visit(node: MdNode) {
    if (node.type === 'link' && node.url && /^(?:https:\/\/affitor\.com)?\/docs(?:[/?#]|$)/.test(node.url)) {
      const url = new URL(node.url, SITE_URL);
      const page = source.getPage(url.pathname.split('/').slice(2));
      const label = plainText(node.children ?? []).trim();
      const title = url.hash ? label : page?.data.title || label;
      if (title && !docs.has(node.url)) docs.set(node.url, title);
    }
    node.children?.forEach(visit);
  }
  visit(await entry.getMDAST() as unknown as MdNode);
  return [...docs];
}

export default async function ChangelogEntryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { entry, slug, older, newer } = await getEntry(params);
  const Body = entry.body;
  const raw = await entry.getText('raw');
  const lead = leadMedia(raw);
  // The lead visual moves above the tags, so the body skips its first occurrence.
  let skipped = false;
  // Digest entries go `# title` → `### Improved`; with no `##` in the body those render as <h2> (h3 look) so
  // the outline does not skip a level. Entries that use `##` keep their own levels.
  const flat = /^### /m.test(raw) && !/^## /m.test(raw);
  const sections = entry.toc.filter(item => item.depth === (flat ? 3 : 2));
  const outline = sections.map(item => <a key={item.url} href={item.url}>{item.title}</a>);
  const docs = await relatedDocs(entry);
  const defaults = useMDXComponents({});
  const MarkdownImage = defaults.img as ComponentType<ComponentProps<'img'>>;
  const H2 = defaults.h2 as ComponentType<ComponentProps<'h2'>>;
  const components = useMDXComponents({
    Callout: NoCallout,
    // Radix includes the tab value in ARIA IDs. Keep spaces in labels only.
    CodeBlockTabs: ({ defaultValue, ...props }: ComponentProps<typeof CodeBlockTabs>) => (
      <CodeBlockTabs {...props} defaultValue={defaultValue && encodeURIComponent(defaultValue)} />
    ),
    CodeBlockTabsTrigger: ({ value, ...props }: ComponentProps<typeof CodeBlockTabsTrigger>) => (
      <CodeBlockTabsTrigger {...props} value={encodeURIComponent(value)} />
    ),
    CodeBlockTab: ({ value, ...props }: ComponentProps<typeof CodeBlockTab>) => (
      <CodeBlockTab {...props} value={encodeURIComponent(value)} />
    ),
    img: (props) => (
      <ZoomImage alt={props.alt ?? ''}>
        <MarkdownImage {...props} />
      </ZoomImage>
    ),
    ...(flat ? { h3: (props: ComponentProps<'h2'>) => <H2 {...props} className={`cl-h3 ${props.className ?? ''}`.trim()} /> } : {}),
    ...(lead
      ? {
          Media: (props: Parameters<typeof Media>[0]) => {
            if (!skipped && props.src === lead.src) {
              skipped = true;
              return null;
            }
            return <Media {...props} />;
          },
        }
      : {}),
  });

  return (
    <main className="cl-entry">
      {/* eslint-disable-next-line react/no-danger -- server-rendered schema; `<` escaped */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(entry, slug) }} />
      <div className="cl-entry-tools">
        <Link className="cl-back" href="/changelog"><ArrowLeft />All updates</Link>
        <CopyLink url={entryUrl(entry)} />
      </div>
      <div className="cl-date">
        <time dateTime={entry.date}>{formatDay(entry.date)}</time>
        <span className="cl-tag cl-tag-type">{typeLabel(entry.type)}</span>
      </div>
      <h1>{entry.title}</h1>
      <p className="cl-lede">{entry.description}</p>
      {entry.action ? (
        <div className="cl-action" role="note">
          <b>{actionText(entry)}.</b> {capitalize(entry.action.who)}: {renderInlineMarkdown(entry.action.what)}
        </div>
      ) : null}
      {sections.length >= 4 && (
        <>
          <aside className="cl-outline">
            <nav aria-label="On this page">
              <strong>On this page</strong>
              {outline}
            </nav>
          </aside>
          <details className="cl-contents">
            <summary>On this page</summary>
            {outline}
          </details>
        </>
      )}
      {lead ? <Media {...lead} /> : null}
      <Chips entry={entry} />
      {entry.deprecations?.length ? (
        <div className="cl-prose">
          <table>
            <thead>
              <tr>
                <th>What</th>
                <th>Replacement</th>
                <th>Sunset</th>
              </tr>
            </thead>
            <tbody>
              {entry.deprecations.map((d) => (
                <tr key={d.what}>
                  <td>{renderInlineMarkdown(d.what)}</td>
                  <td>{renderInlineMarkdown(d.replacement)}</td>
                  <td>{formatDay(d.sunset)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <div className="cl-prose">
        <Body components={components} />
      </div>
      {docs.length > 0 && (
        <nav className="cl-docs" aria-label="Related documentation">
          <strong><BookOpen />Related documentation</strong>
          {docs.map(([href, title]) => <a key={href} href={href}>{title}</a>)}
        </nav>
      )}
      <nav className="cl-pn" aria-label="More updates">
        {older && <AdjacentUpdate entry={older} />}
        {newer && <AdjacentUpdate entry={newer} newer />}
      </nav>
    </main>
  );
}
