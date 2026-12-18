import type { Metadata } from 'next';
import type { ComponentProps, ReactNode } from 'react';
import { notFound } from 'next/navigation';
import FdLink from 'fumadocs-core/link';
import { blog } from '@/../.source/server';
import { useMDXComponents } from '@/../mdx-components';
import { Cover } from '@/components/blog/covers';
import { ArticleContents } from '@/components/blog/article-contents';
import { ArticleFaq } from '@/components/blog/comparison/article-faq';
import { CodeBlock } from '@/components/docs/reading';
import '../blog.css';
import { BlogShell } from '@/components/blog/blog-shell';
import { formatDate, postSlug } from '@/components/blog/post-meta';
import { BLOG_DOCS_ORIGIN, BLOG_URL, SITE_URL, shareCard } from '@/lib/site';

function getPost(slug: string) {
  return blog.find((post) => postSlug(post.info.path) === slug);
}

type Post = NonNullable<ReturnType<typeof getPost>>;

/**
 * MDX `a` override: post links to docs pages (`/docs/...` or `https://affitor.com/docs/...`)
 * go through BLOG_DOCS_ORIGIN (see site.ts). The .md twins keep the canonical URL.
 */
function BlogPostLink({ href, ...props }: ComponentProps<typeof FdLink>) {
  const docsPath = href?.replace(/^https:\/\/affitor\.com(?=\/docs(?:[/?#]|$))/, '');
  const resolved = docsPath && /^\/docs(?:[/?#]|$)/.test(docsPath) ? `${BLOG_DOCS_ORIGIN}${docsPath}` : href;
  return <FdLink href={resolved} {...props} />;
}

/** "Son Piaz, Founder" -> "Son Piaz" (role suffix is byline decoration, not the Person name). */
function authorName(author: string) {
  return author.split(',')[0].trim();
}

/** Flatten a TOC title (ReactNode: string | element | array) to plain text. */
function tocTitleToText(title: unknown): string {
  if (typeof title === 'string' || typeof title === 'number') return String(title);
  if (Array.isArray(title)) return title.map(tocTitleToText).join('');
  if (title && typeof title === 'object' && 'props' in title) {
    return tocTitleToText((title as { props: { children?: unknown } }).props.children);
  }
  return '';
}

/**
 * Server-rendered JSON-LD graph per AI-RANK-redesign.md A2, driven entirely by
 * frontmatter: BlogPosting always; FAQPage when `faq:`; ItemList when `tools:`;
 * HowTo when `howto: true` (steps from "Step N" H2s in the TOC); BreadcrumbList always.
 */
function buildJsonLd(post: Post, slug: string) {
  const url = `${BLOG_URL}/${slug}`;
  const dateModified = post.updated ?? post.date;
  const graph: object[] = [];

  graph.push({
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.metaDescription ?? post.description,
    datePublished: post.date,
    dateModified,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    author: post.authors.map((author) => ({
      '@type': 'Person',
      name: authorName(author),
      url: 'https://affitor.com',
    })),
    publisher: {
      '@type': 'Organization',
      name: 'Affitor',
      url: 'https://affitor.com',
    },
    ...(post.image ? { image: `${SITE_URL}${post.image}` } : {}),
  });

  if (post.faq?.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: post.faq.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    });
  }

  if (post.tools?.length) {
    graph.push({
      '@type': 'ItemList',
      itemListElement: post.tools.map((name, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name,
        url,
      })),
    });
  }

  if (post.howto) {
    // One HowToStep per "Step N" H2; fall back to all H2s if none are numbered.
    // TOC titles compile as ReactNode (arrays/elements even for plain text), so
    // flatten to text instead of type-guarding on string.
    const h2s = post.toc
      .filter((item) => item.depth === 2)
      .map((item) => ({ url: item.url, title: tocTitleToText(item.title) }))
      .filter((item) => item.title.length > 0);
    const stepH2s = h2s.filter((item) => /^step\s*\d/i.test(item.title));
    const steps = stepH2s.length > 0 ? stepH2s : h2s;
    if (steps.length > 0) {
      graph.push({
        '@type': 'HowTo',
        name: post.title,
        description: post.metaDescription ?? post.description,
        step: steps.map((item, i) => ({
          '@type': 'HowToStep',
          position: i + 1,
          name: item.title,
          url: `${url}${item.url}`,
        })),
      });
    }
  }

  graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://affitor.com' },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: BLOG_URL },
      { '@type': 'ListItem', position: 3, name: post.title, item: url },
    ],
  });

  return { '@context': 'https://schema.org', '@graph': graph };
}

export function generateStaticParams() {
  return blog.map((post) => ({ slug: postSlug(post.info.path) }));
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const post = getPost(slug);
  if (!post) notFound();

  return {
    // absolute: the blog skips the docs layout's title template; same format, "<page> · Affitor".
    title: { absolute: `${post.title} · Affitor` },
    description: post.metaDescription ?? post.description,
    alternates: {
      // Canonical home of every post is the proxied affitor.com/blog zone.
      canonical: `${BLOG_URL}/${slug}`,
      // machine-readable markdown twin of this post
      types: { 'text/markdown': `/blog/${slug}.md` },
    },
    openGraph: {
      title: post.title,
      description: post.metaDescription ?? post.description,
      type: 'article',
      url: `${BLOG_URL}/${slug}`,
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      images: [post.image ? { url: `${SITE_URL}${post.image}` } : shareCard(post.title)],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.metaDescription ?? post.description,
      images: [post.image ? `${SITE_URL}${post.image}` : shareCard(post.title).url],
    },
  };
}

function PostAction({ children }: { children: ReactNode }) {
  return <div className="blog-action">{children}</div>;
}

function BlogEnd({ comparisons }: { comparisons?: boolean }) {
  return (
    <nav className="blog-end" id={comparisons ? 'more-comparisons' : undefined} aria-label="Other articles">
      <a href="/blog">← All posts</a>
      {comparisons && <a href="/blog/compare">All comparisons →</a>}
    </nav>
  );
}

function Pre(props: ComponentProps<'pre'> & { 'data-language'?: string }) {
  const lang = props['data-language'] ?? 'text';
  const names: Record<string, string> = {
    js: 'JavaScript', javascript: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript',
    bash: 'Bash', shell: 'Bash', python: 'Python', text: 'Text',
  };
  return <CodeBlock language={names[lang] ?? lang.toUpperCase()}><pre {...props} tabIndex={0} /></CodeBlock>;
}

function TableGroup({ children, label }: { children: ReactNode; label?: string }) {
  return <>{label && <h3>{label}</h3>}{children}</>;
}

export default async function BlogPostPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const post = getPost(slug);
  if (!post) notFound();

  const Body = post.body;
  const components = useMDXComponents({
    a: BlogPostLink, pre: Pre, h2: 'h2', h3: 'h3', h4: 'h4',
    table: props => <div className="blog-table" tabIndex={0}><table {...props} /></div>,
    Section: 'section', Quadrant: TableGroup, CostTable: TableGroup, GroupTable: TableGroup,
    ScenarioTable: TableGroup, FeatureMatrix: TableGroup, Faq: ArticleFaq,
    Cta: PostAction, InlineCta: PostAction, BlogEnd,
    Callout: ({ type, children }: { type?: string; children: ReactNode }) =>
      <blockquote>{type === 'warning' && <strong>Warning</strong>}{children}</blockquote>,
  });
  const headings = post.toc.filter(item => item.depth === 2)
    .map(item => ({ url: item.url, title: tocTitleToText(item.title) }));
  const jsonLd = buildJsonLd(post, slug);
  const schema = (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger -- server-rendered schema; `<` escaped below
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
      }}
    />
  );

  return (
    <BlogShell>
      {schema}
      <article className="ad-article blog-reader">
        <header className="blog-mast">
          <div>
            <a href="/blog">Blog</a> · <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.category}
          </div>
          <h1>{post.title}</h1>
          <p>{post.description}</p>
          <div>
            {post.authors.join(', ')} · Updated {formatDate(post.updated ?? post.date)}
            {post.readTime && <> · {post.readTime}</>}
          </div>
        </header>
        <Cover slug={slug} image={post.image} banner />
        {headings.length > 0 && <ArticleContents items={headings} />}
        <div className="blog-body">
          <Body components={components} />
        </div>
      </article>
    </BlogShell>
  );
}
