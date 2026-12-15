import { notFound } from 'next/navigation';
import type { ComponentPropsWithoutRef } from 'react';
import { ArrowLeft, ArrowRight, ChevronRight } from 'lucide-react';
import type { MDXComponents } from 'mdx/types';
import { NextStep } from '@/components/mdx/next-step';
import { PageMeta } from '@/components/mdx/page-meta';
import { Flow, FlowStep } from '@/components/mdx/flow';
import { VerifySuccess } from '@/components/mdx/verify-success';
import { ParamList, ParamField } from '@/components/mdx/param-field';
import { CodeGroup } from '@/components/mdx/code-group';
import { AgentPrompt } from '@/components/mdx/agent-prompt';
import { Callout } from '@/components/mdx/callout';
import { source } from '@/lib/source';
import { contextFor } from '@/lib/docs-nav';
import { getDocArticle } from '@/lib/agent-md';
import { DOCS_URL, shareCard } from '@/lib/site';
import { DocsShell } from '@/components/docs-shell';
import { StepMedia } from '@/components/docs/step-media';
import { ExploreGrid, WorkflowTable } from '@/components/docs/home';
import { ActiveHeading, CodeBlock, PageTools } from '@/components/docs/reading';

type Props = { params: Promise<{ slug?: string[] }> };
type Page = NonNullable<ReturnType<typeof source.getPage>>;
const labels: Record<string, string> = {
  js: 'JavaScript', javascript: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript',
  bash: 'Bash', shell: 'Bash', json: 'JSON', html: 'HTML', python: 'Python', text: 'Text',
};

function Pre(props: ComponentPropsWithoutRef<'pre'> & { 'data-language'?: string }) {
  const lang = props['data-language'] ?? 'text';
  return <CodeBlock language={labels[lang] ?? lang.toUpperCase()}><pre {...props} tabIndex={0} /></CodeBlock>;
}

const components: MDXComponents = {
  NextStep, PageMeta, Flow, FlowStep, VerifySuccess, ParamList, ParamField, CodeGroup, AgentPrompt, Callout,
  pre: Pre, StepMedia, ExploreGrid, WorkflowTable, HomeMarkdown: () => null,
  h3: ({ id, children }) => <h3 id={id}><a href={'#' + id}>{children}</a></h3>,
  a: props => <a {...props} />,
  table: props => <div className="ad-table" tabIndex={0}><table {...props} /></div>,
};

function DocsArticle({ page }: { page: Page }) {
  const { group, section, previous, next, item } = contextFor(page.url);
  const Body = page.data.body;
  if (page.url === '/docs') return <article data-page-id={item?.id} className="ad-home"><Body components={components} /><PageTools href="/docs/index.md" compact /></article>;
  const outline = page.data.toc.filter(entry => entry.depth <= 3);
  const label = item?.breadcrumb || section?.title || item?.label || page.data.title;
  const audience = item?.audience || group?.title;
  const byRole: Record<string, string> = { Brands: 'run-a-program', Partners: 'earn-as-a-partner', Developers: 'connect-your-product' };
  const roleId = audience && byRole[audience];
  const outlineLinks = outline.map(entry =>
    <a href={entry.url} key={entry.url} data-level={entry.depth}>{entry.title}</a>
  );
  const articleComponents: MDXComponents = {
    ...components,
    h2: ({ id, children }) => <>
      {outline[0]?.url === '#' + id && <details className="ad-small-outline">
        <summary>On this page<ChevronRight /></summary>
        <nav aria-label="Sections">{outlineLinks}</nav>
      </details>}
      <h2 id={id}><a href={'#' + id}>{children}</a></h2>
    </>,
  };
  const breadcrumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Docs', item: DOCS_URL },
      { '@type': 'ListItem', position: 2, name: page.data.title, item: getDocArticle(page).url },
    ],
  };
  return <div className="ad-reader">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, '\\u003c') }} />
    <article data-page-id={item?.id} className="ad-article">
      <nav aria-label="Breadcrumb" className="ad-crumb">
        <a href="/docs">Docs</a><ChevronRight />{roleId ? <a href={'/docs#' + roleId}>{audience}</a> : audience}<ChevronRight /><span>{label}</span>
      </nav>
      <h1>{page.data.title}</h1>
      <div className="ad-prose"><Body components={articleComponents} /></div>
      <nav className="ad-neighbours" aria-label="Previous and next pages">
        {previous && <a href={previous.url}><ArrowLeft />{previous.label}</a>}
        {next && <a href={next.url}>{next.label}<ArrowRight /></a>}
      </nav>
    </article>
    <aside className="ad-toc">
      {outline.length > 0 && <>
        <strong>On this page</strong>
        <nav aria-label="On this page">
          {outlineLinks}
        </nav>
        <ActiveHeading />
      </>}
      <PageTools href={page.url + '.md'} />
    </aside>
  </div>;
}

export default async function DocsPage({ params }: Props) {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  return <DocsShell url={page.url}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: getDocArticle(page).jsonLd }} />
    <DocsArticle page={page} />
  </DocsShell>;
}

export function generateStaticParams() { return source.generateParams(); }

export async function generateMetadata({ params }: Props) {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  const { title, description } = page.data;
  return {
    title: { absolute: title + ' · Affitor Docs' }, description,
    openGraph: { title, description, images: [shareCard(title)] },
    twitter: { card: 'summary_large_image', title, description, images: [shareCard(title).url] },
    alternates: { canonical: getDocArticle(page).url, types: { 'text/markdown': page.url === '/docs' ? '/docs/index.md' : page.url + '.md' } },
  };
}
