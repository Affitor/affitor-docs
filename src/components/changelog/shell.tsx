'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Moon, Search, Sun } from 'lucide-react';
import { BlogNav } from '@/components/blog/blog-nav';
import Finder, { type SearchItem } from '@/components/docs/finder';
import { CopyLink } from './copy-link';
import { SITE_URL } from '@/lib/site';

export function ChangelogShell({ children, items }: { children: ReactNode; items: SearchItem[] }) {
  const path = usePathname();
  const current = items.find(item => item.url === path);
  const [dark, setDark] = useState(false);
  const [search, setSearch] = useState(false);
  useEffect(() => {
    function sync() {
      try { setDark(localStorage.getItem('docs-theme') === 'dark'); } catch { /* Storage is optional. */ }
    }
    function key(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return;
      if (((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') || event.key === '/') {
        event.preventDefault();
        setSearch(true);
      }
    }
    sync();
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('keydown', key);
    };
  }, []);
  useEffect(() => setSearch(false), [path]);

  function toggle() {
    setDark(!dark);
    try { localStorage.setItem('docs-theme', dark ? 'light' : 'dark'); } catch { /* Keep the in-memory choice. */ }
  }

  return (
    <div className={dark ? 'cl-shell dark' : 'cl-shell'}>
      <BlogNav />
      <div className="cl-path">
        <div>
          <nav aria-label="Breadcrumb">
            <Link href="/changelog" aria-current={current ? undefined : 'page'}>Changelog</Link>
            <button className="cl-tool" type="button" aria-label="Search changelog" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K /" onClick={() => setSearch(true)}>
              <Search />
            </button>
            {current && <><ChevronRight aria-hidden /><span aria-current="page">{current.content}</span></>}
          </nav>
          {current && <CopyLink url={SITE_URL + current.url} />}
          <button type="button" className="cl-tool" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggle}>
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </div>
      {search && <Finder items={items} close={() => setSearch(false)} />}
      {children}
    </div>
  );
}
