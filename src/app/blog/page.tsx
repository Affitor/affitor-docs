import type { Metadata } from 'next';
import { covers } from '@/components/blog/covers';
import { BlogFeed } from '@/components/blog/feed';
import './blog.css';
import { BlogShell } from '@/components/blog/blog-shell';
import { postSlug } from '@/components/blog/post-meta';
import { BLOG_DESCRIPTION, sortedPosts, type Post } from '@/lib/blog';
import { BLOG_URL, SITE_URL, shareCard } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: 'Blog · Affitor' },
  description: BLOG_DESCRIPTION,
  // Canonical home of the blog is the proxied affitor.com/blog zone; /blog.md is its machine-readable twin.
  alternates: { canonical: BLOG_URL, types: { 'text/markdown': '/blog.md' } },
  openGraph: {
    title: 'Affitor Blog',
    description:
      'Essays, launches, and guides from the team building Affitor.',
    type: 'website',
    url: BLOG_URL,
    images: [shareCard('Affitor Blog')],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Affitor Blog',
    description:
      'Essays, launches, and guides from the team building Affitor.',
    images: [shareCard('Affitor Blog').url],
  },
};

/** CollectionPage of every post, in the page's order (same list as /blog.md); each post page has its own BlogPosting. */
function jsonLd(posts: Post[]) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': BLOG_URL,
    url: BLOG_URL,
    name: 'Affitor Blog',
    description: BLOG_DESCRIPTION,
    publisher: { '@type': 'Organization', name: 'Affitor', url: SITE_URL },
    mainEntity: {
      '@type': 'ItemList',
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      numberOfItems: posts.length,
      itemListElement: posts.map((post, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `${BLOG_URL}/${postSlug(post.info.path)}`,
        name: post.title,
      })),
    },
  }).replace(/</g, '\\u003c');
}

export default function BlogIndexPage() {
  const posts = sortedPosts();
  const order = Object.keys(covers);
  const cards = posts.map(({ info, title, category, date, image }) => ({
    slug: postSlug(info.path), title, category, date, image,
  }));
  // New posts appear first until the next editorial selection. Keep JSON-LD aligned with /blog.md.
  cards.sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug));
  return (
    <BlogShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(posts) }} />
      <BlogFeed posts={cards} />
    </BlogShell>
  );
}
