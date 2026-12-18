'use client';

import { useEffect, useRef, useState } from 'react';

export function ArticleContents({ items }: { items: { url: string; title: string }[] }) {
  const [active, setActive] = useState(items[0]?.url);
  const rail = useRef<HTMLElement>(null);
  const mobile = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const nodes = items.map(item => document.getElementById(item.url.slice(1))).filter(node => node !== null);
    function update() {
      const heading = nodes.filter(node => node.getBoundingClientRect().top <= 150).at(-1) ?? nodes[0];
      if (heading) setActive('#' + heading.id);
    }
    function jump() {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target instanceof HTMLDetailsElement) target.open = true;
      update();
    }
    jump();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('hashchange', jump);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('hashchange', jump);
    };
  }, [items]);

  useEffect(() => {
    const box = rail.current;
    const link = box?.querySelector('[aria-current]');
    if (!box || !link) return;
    const { top, bottom } = link.getBoundingClientRect();
    const bounds = box.getBoundingClientRect();
    if (bottom > bounds.bottom) box.scrollTop += bottom - bounds.bottom;
    if (top < bounds.top) box.scrollTop -= bounds.top - top;
  }, [active]);

  const links = items.map(({ url, title }) => (
    <a key={url} href={url} aria-current={active === url ? 'location' : undefined}
      onClick={() => { if (mobile.current) mobile.current.open = false; }}>
      {title}
    </a>
  ));
  return (
    <>
      <details className="blog-outline" ref={mobile}>
        <summary>On this page</summary>
        <nav aria-label="On this page">{links}</nav>
      </details>
      <aside className="blog-rail">
        <nav ref={rail} aria-label="On this page"><strong>On this page</strong>{links}</nav>
      </aside>
    </>
  );
}
