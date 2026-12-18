'use client';

import { useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import Link from 'next/link';
import { covers, Cover } from './covers';
import { formatDate } from './post-meta';

type Card = { slug: string; title: string; category: string; date: string; image?: string };
const pageSize = 9;

export function BlogFeed({ posts }: { posts: Card[] }) {
  const [topic, select] = useState('All posts');
  const [term, search] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const grid = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const topics = ['All posts', ...new Set(posts.map(post => post.category))];
  const matches = posts.filter(({ slug, title, category }) =>
    (topic === 'All posts' || category === topic) &&
    [title, covers[slug]?.title, category].join(' ').toLowerCase().includes(term.trim().toLowerCase()),
  );
  function reset() {
    search('');
    setLimit(pageSize);
    field.current?.focus();
  }
  return (
    <div className="blog-feed">
      <h1>Blog</h1>
      <div className="blog-toolbar">
        <div className="blog-topics" role="group" aria-label="Topics">
          {topics.map(name => (
            <button key={name} aria-pressed={name === topic} onClick={() => { select(name); setLimit(pageSize); }}>
              {name === 'Guide' || name === 'Comparison' ? name + 's' : name}
            </button>
          ))}
        </div>
        <div className="blog-search">
          <Search size={17} aria-hidden />
          <input ref={field} placeholder="Search posts" aria-label="Search posts" value={term}
            onChange={event => { search(event.target.value); setLimit(pageSize); }} />
          {term && <button aria-label="Clear search" onClick={reset}><X size={16} /></button>}
        </div>
      </div>
      <p className="sr-only" role="status">{Math.min(limit, matches.length)} of {matches.length} posts</p>
      <div ref={grid} className="blog-grid">
        {matches.map(({ slug, category, date, title, image }, index) => (
          <Link key={slug} hidden={index >= limit} href={'/blog/' + slug}>
            <Cover slug={slug} image={image} />
            <h2>{covers[slug]?.title ?? title}</h2>
            <div><strong>{category}</strong><time dateTime={date}>{formatDate(date)}</time></div>
          </Link>
        ))}
      </div>
      {!matches.length && <div className="blog-more">
        <p>No posts match your search.</p>
        <button onClick={() => { select('All posts'); reset(); }}>Show all posts</button>
      </div>}
      {matches.length > limit && <div className="blog-more">
        <button onClick={() => {
          const first = grid.current?.querySelector<HTMLAnchorElement>('a[hidden]');
          setLimit(limit + pageSize);
          requestAnimationFrame(() => first?.focus());
        }}>Show more posts</button>
      </div>}
    </div>
  );
}
