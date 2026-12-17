'use client';

import { useEffect, useRef, useState, lazy } from 'react';
import { Ellipsis, LifeBuoy, Menu, Moon, Search, Sun, X } from 'lucide-react';

const Finder = lazy(() => import('./finder'));

function store(name: string, value: string) {
  try { localStorage.setItem(name, value); } catch { /* Storage is optional. */ }
}

function ThemeToggle() {
  const timer = useRef<number | undefined>(undefined);
  const next = useRef<string | null>(null);
  const lastPaint = useRef(-Infinity);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const sync = () => {
      const root = document.documentElement;
      try { root.dataset.docsTheme = localStorage.getItem('docs-theme') === 'dark' ? 'dark' : 'light'; } catch {}
      next.current = null;
      setDark(root.dataset.docsTheme === 'dark');
    };
    sync();
    window.addEventListener('pageshow', sync);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('pageshow', sync);
    };
  }, []);
  function toggle() {
    const root = document.documentElement;
    const theme = (next.current ?? root.dataset.docsTheme) === 'dark' ? 'light' : 'dark';
    next.current = theme;
    store('docs-theme', theme);
    setDark(theme === 'dark');
    clearTimeout(timer.current);
    function paint() {
      if (root.dataset.docsTheme !== theme) {
        root.dataset.docsTheme = theme;
        lastPaint.current = performance.now();
      }
    }
    if (performance.now() - lastPaint.current >= 300) paint();
    else timer.current = window.setTimeout(paint, 160);
  }
  const title = dark ? 'Switch to light theme' : 'Switch to dark theme';
  return <button aria-label={title} title={title} onClick={toggle} className="ad-tool ad-theme"><Sun /><Moon /></button>;
}

export function HeaderTools() {
  const [search, setSearch] = useState(false);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]') ||
          (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]'))) return;
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || e.key === '/') {
        e.preventDefault();
        setSearch(true);
      }
    }
    document.addEventListener('keydown', key);
    const rail = document.querySelector('.ad-left');
    const active = rail?.querySelector('[aria-current=page]');
    if (rail && active && active.getBoundingClientRect().bottom > innerHeight - 50)
      rail.scrollTop += active.getBoundingClientRect().top - innerHeight * 0.55;
    return () => document.removeEventListener('keydown', key);
  }, []);
  return <>
    <button className="ad-search" aria-label="Search docs" onClick={() => setSearch(true)}>
      <Search /><span>Search docs</span><kbd>⌘ K</kbd>
    </button>
    {search && <Finder close={() => setSearch(false)} />}
    <ThemeToggle />
  </>;
}

export function MoreMenu() {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: Event) => {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    const esc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
      document.removeEventListener('keydown', esc);
    };
  }, []);
  return <details ref={menu} className="ad-more">
    <summary aria-label="More options" className="ad-tool"><Ellipsis /></summary>
    <nav aria-label="More resources">
      <a href="/docs/help/contact"><LifeBuoy />Contact support</a>
      <a href="/docs/llms.txt">llms.txt</a>
      <a href="/docs/openapi.json">OpenAPI</a>
      <a href="/changelog">Changelog</a>
    </nav>
  </details>;
}

export function MobileNavigation() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const el = document.getElementById('docs-navigation');
    const main = document.getElementById('docs-content');
    if (!el || !main) return;
    const close = () => { setOpen(false); trigger.current?.focus(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const size = matchMedia('(max-width: 900px)');
    document.addEventListener('keydown', key);
    size.addEventListener('change', close);
    el.dataset.open = 'true';
    main.inert = true;
    const item = el.querySelector<HTMLElement>('[aria-current=page]') ?? el.querySelector<HTMLElement>('a');
    item?.focus({ preventScroll: true });
    item?.scrollIntoView({ block: 'nearest' });
    return () => {
      delete el.dataset.open;
      main.inert = false;
      document.removeEventListener('keydown', key);
      size.removeEventListener('change', close);
    };
  }, [open]);
  return <>
    <button ref={trigger} className="ad-tool ad-menu" aria-label="Menu" aria-expanded={open} aria-controls="docs-navigation" onClick={() => setOpen(!open)}>
      {open ? <X /> : <Menu />}
    </button>
    {open && <button className="ad-scrim" aria-label="Close menu" onClick={() => setOpen(false)} />}
  </>;
}
