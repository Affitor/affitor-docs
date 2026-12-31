'use client';

import { useEffect, useRef, useState, lazy, useSyncExternalStore, Suspense, Fragment } from 'react';
import { BookOpen, Building2, CircleHelp, CodeXml, Ellipsis, House, LifeBuoy, Menu, Moon, Search, Sun, UserRound, X } from 'lucide-react';
import type { SearchItem } from './finder';

const Finder = lazy(() => import('./finder'));

function store(name: string, value: string) {
  try { localStorage.setItem(name, value); } catch { /* Storage is optional. */ }
}

export function ThemeToggle() {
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

const roles = [
  { label: 'Docs', group: 'Get started', id: '', icon: BookOpen },
  { label: 'Brand', group: 'Brands', id: 'run-a-program', icon: Building2 },
  { label: 'Partner', group: 'Partners', id: 'earn-as-a-partner', icon: UserRound },
  { label: 'Developer', group: 'Developers', id: 'connect-your-product', icon: CodeXml },
];

function watchHash(sync: () => void) {
  window.addEventListener('hashchange', sync);
  return () => window.removeEventListener('hashchange', sync);
}

export function useDocsHash() {
  return useSyncExternalStore(watchHash, () => location.hash.slice(1), () => '');
}

function roleFor(group: string | undefined, hash: string) {
  return roles.find(r => r.group === group && r.id) ?? roles.find(r => r.id === hash.split('/')[0]) ?? roles[0];
}

export function RoleLinks({ group }: { group?: string }) {
  const current = roleFor(group, useDocsHash());
  return <nav aria-label="Browse by role" className="ad-roles">
    {roles.map(({ label, id, icon: Icon }) =>
      <a key={label} href={id ? '/docs#' + id : '/docs'} aria-current={group !== 'Help' && current.id === id ? 'true' : undefined}>
        <Icon />{label}
      </a>)}
    <a href="/docs/help" aria-current={group === 'Help' ? 'true' : undefined}><CircleHelp />Help</a>
  </nav>;
}

export function Breadcrumb({ group, section, title, sections, parent }: {
  parent?: { label: string; href: string }; group?: string; section?: string; title?: string; sections?: string[];
}) {
  const hash = useDocsHash();
  const role = roleFor(group, title ? '' : hash);
  const topic = section || sections?.find(name => hash === role.id + '/' + encodeURIComponent(name));
  const trail = [{ label: 'Home', href: '/docs' }];
  if (group === 'Help' && title !== 'Help') trail.push({ label: 'Help', href: '/docs/help' });
  if (parent) trail.push(parent);
  if (role.id && group !== 'Help') trail.push({ label: role.label, href: '/docs#' + role.id });
  if (topic) trail.push({ label: topic, href: '/docs#' + role.id + '/' + encodeURIComponent(topic) });
  if (title) trail.push({ label: title, href: '' });
  else if (hash === 'directory') trail.push({ label: 'All guides', href: '' });
  return <nav aria-label="Breadcrumb" className="ad-crumb" data-help-article={parent ? true : undefined}>
    {trail.map(({ label, href }, index) => <Fragment key={index}>
      {index > 0 && <span aria-hidden="true">/</span>}
      {index === trail.length - 1
        ? <span aria-current="page" title={label}>{label}</span>
        : <a href={href}>{label}</a>}
    </Fragment>)}
  </nav>;
}

export function DocsSearch({ suggestions }: { suggestions: SearchItem[] }) {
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
    const rail = document.querySelector('.ad-branch');
    const active = rail?.querySelector('[aria-current=page]');
    if (rail && active && active.getBoundingClientRect().bottom > rail.getBoundingClientRect().bottom)
      active.scrollIntoView({ block: 'nearest' });
    return () => document.removeEventListener('keydown', key);
  }, []);
  return <>
    <button className="ad-tool ad-search" aria-label="Search docs" title="Search docs (⌘ K / Ctrl K)"
      aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K /" onClick={() => setSearch(true)}>
      <Search />
    </button>
    {search && <Suspense fallback={null}><Finder suggestions={suggestions} close={() => setSearch(false)} /></Suspense>}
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
      <a href="https://affitor.com/home"><House />Homepage</a>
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
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close(); };
    const onLink = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('a')) close();
    };
    el.addEventListener('click', onLink);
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
      el.removeEventListener('click', onLink);
    };
  }, [open]);
  return <>
    <button ref={trigger} className="ad-tool ad-menu" aria-label="Menu" aria-expanded={open} aria-controls="docs-navigation" onClick={() => setOpen(!open)}>
      {open ? <X /> : <Menu />}
    </button>
    {open && <button className="ad-scrim" aria-label="Close menu" onClick={() => setOpen(false)} />}
  </>;
}
