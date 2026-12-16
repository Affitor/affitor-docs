'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Ellipsis, Moon, Sun } from 'lucide-react';
import { AccountMenu } from '@/components/account-menu';
import { PublicLink } from '@/components/public-link';
import { DASHBOARD_LABEL, DOCS_LINK, HEADER_NAV, HOME_URL, LOGIN_LINK, SIGNUP_LINK, isHeaderMenu } from '@/config/site-nav';
import { useDashboardHref } from '@/lib/signed-in';

function SiteMenu({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <button className="cl-tool" type="button" popoverTarget="cl-nav" aria-label="More links">
        <Ellipsis />
      </button>
      <nav id="cl-nav" popover="auto" aria-label="More links" onClick={(event) => {
        if ((event.target as Element).closest('a')) event.currentTarget.hidePopover();
      }}>
        {!signedIn && (
          <>
            <a href={LOGIN_LINK.href}>{LOGIN_LINK.label}</a>
            <a href={SIGNUP_LINK.href}>{SIGNUP_LINK.label}</a>
          </>
        )}
        {HEADER_NAV.map((item) => isHeaderMenu(item) ? (
          <div key={item.label}>
            <strong>{item.label}</strong>
            {item.groups.flatMap(group => group.items).map(link => (
              <PublicLink key={link.href} href={link.href}>{link.label}</PublicLink>
            ))}
            {item.feature && <PublicLink href={item.feature.href}>{item.feature.label}</PublicLink>}
          </div>
        ) : <PublicLink key={item.href} href={item.href}>{item.label}</PublicLink>)}
      </nav>
    </>
  );
}

// Follow the Docs preference without changing the document theme on other routes.
export function ChangelogShell({ children }: { children: ReactNode }) {
  const dashboard = useDashboardHref();
  const [dark, setDark] = useState(false);
  useEffect(() => {
    function sync() {
      try { setDark(localStorage.getItem('docs-theme') === 'dark'); } catch { /* Storage is optional. */ }
    }
    sync();
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  function toggle() {
    setDark(!dark);
    try { localStorage.setItem('docs-theme', dark ? 'light' : 'dark'); } catch { /* Keep the in-memory choice. */ }
  }

  return (
    <div className={dark ? 'cl-shell dark' : 'cl-shell'}>
      <header className="cl-top">
        <div className="cl-brand">
          <PublicLink href={HOME_URL} aria-label="Affitor home">Affitor</PublicLink>
          <Link href="/changelog">Changelog</Link>
        </div>
        <nav aria-label="Site">
          <a href={DOCS_LINK.href}>{DOCS_LINK.label}</a>
          <a href="/blog">Blog</a>
          {HEADER_NAV.map(item => !isHeaderMenu(item) && <PublicLink key={item.href} href={item.href}>{item.label}</PublicLink>)}
        </nav>
        <div className="cl-tools">
          <button type="button" className="cl-tool" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggle}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <a className="cl-signup" data-signed-in={dashboard ? true : undefined} href={dashboard || SIGNUP_LINK.href}>{dashboard ? DASHBOARD_LABEL : 'Sign up'}</a>
          {dashboard && <AccountMenu />}
          <SiteMenu signedIn={!!dashboard} />
        </div>
      </header>
      {children}
    </div>
  );
}
