'use client';

import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowRight, Building2, CodeXml, LayoutGrid, List, PanelsTopLeft, UserRound } from 'lucide-react';
import type { DemoMedia } from './home-demo';

const Demo = lazy(() => import('./home-demo'));
const paths = [
  {
    id: 'run-a-program', label: 'Brand', icon: Building2, title: 'Launch your program',
    steps: [
      ['/docs/brand/quickstart', 'Create a program', 'Choose your website and set a commission.'],
      ['/docs/tracking', 'Connect tracking', 'Match a referral click to a paid order.'],
      ['/docs/brand/partners', 'Welcome your first partners', 'Review applications and check their group.'],
    ],
    questions: [
      ['/docs/tracking/diagnostics', 'Why is a sale missing?'],
      ['/docs/brand/remove-partner#restore-a-partner', 'How do I restore a partner?'],
      ['/docs/brand/commissions#partial-refunds', 'What changes after a refund?'],
    ],
  },
  {
    id: 'earn-as-a-partner', label: 'Partner', icon: UserRound, title: 'Earn as a partner',
    steps: [
      ['/docs/partners/join', 'Find a program', 'Compare terms and apply to a brand.'],
      ['/docs/partners/links', 'Share your link', 'Choose a landing page for your audience.'],
      ['/docs/partners/payouts', 'Get paid', 'Check your balance and request a withdrawal.'],
    ],
    questions: [
      ['/docs/partners/payouts#withdrawal-status', 'Why did my withdrawal change?'],
      ['/docs/partners/links', 'Where can I find my referral link?'],
    ],
  },
  {
    id: 'connect-your-product', label: 'Developer', icon: CodeXml, title: 'Connect your product',
    steps: [
      ['/docs/brand/api-keys', 'Choose a program key', 'Check the access your integration needs.'],
      ['/docs/api/test-event', 'Run a test chain', 'Simulate a click, a signup, and a purchase.'],
      ['/docs/api/readiness', 'Check readiness', 'Resolve blockers and check for live orders.'],
    ],
    questions: [
      ['/docs/tracking/diagnostics', 'Why is a sale missing?'],
      ['/docs/api/readiness', 'Did my test confirm a live sale?'],
    ],
  },
] as const;
const tabs = [{ id: 'all', label: 'All guides', icon: LayoutGrid }, ...paths];
type Group = { title: string; sections: { title: string; items: { url: string; label: string }[] }[] };
type Props = { popular: ReactNode; children: ReactNode; media: DemoMedia; groups: Group[] };

export function HomeExplorer({ popular, children, media, groups }: Props) {
  const [view, setView] = useState('all');
  const [list, setList] = useState(false);
  const filters = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = paths.find(p => p.id === view);
  const directory = view === 'directory';
  const total = groups.flatMap(group => group.sections.flatMap(section => section.items)).length;
  useEffect(() => {
    function sync() {
      const key = location.hash.slice(1);
      setView(key === 'directory' || paths.some(p => p.id === key) ? key : 'all');
      if (['workflows', 'explore-affitor'].includes(key)) {
        requestAnimationFrame(() => document.getElementById(key)?.scrollIntoView());
      }
    }
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  function choose(key: string, reveal = false) {
    setView(key);
    const url = new URL(location.href);
    url.hash = key === 'all' ? '' : key;
    if (url.href !== location.href) history.pushState(history.state, '', url);
    if (reveal) {
      const tab = filters.current?.querySelector<HTMLButtonElement>('[data-role="' + key + '"]');
      (tab ?? heading.current)?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
    }
  }
  function keys(e: KeyboardEvent, i: number) {
    const moves: Record<string, number> = {
      ArrowLeft: (i + tabs.length - 1) % tabs.length, ArrowRight: (i + 1) % tabs.length,
      Home: 0, End: tabs.length - 1,
    };
    const to = moves[e.key];
    if (to === undefined) return;
    e.preventDefault();
    filters.current?.querySelectorAll('button')[to]?.focus();
    choose(tabs[to].id);
  }

  return (
    <div className="adh-main" data-view={view} data-layout={list && view !== 'all' ? 'list' : 'grid'}>
      <h1 ref={heading} tabIndex={-1}>Affitor Docs</h1>
      <p className="adh-lead">Run an affiliate program, earn commissions, or connect tracking to your product.</p>
      <div className="adh-filter" id="directory">
        <div className="adh-roles" role="group" ref={filters} aria-label="Filter guides by role">
          {tabs.map(({ id, label, icon: Icon }, i) => (
            <button type="button" key={id} data-role={id} aria-pressed={view === id || (directory && i === 0)}
              onClick={() => choose(id)} onKeyDown={e => keys(e, i)}><Icon />{label}</button>
          ))}
        </div>
        {view === 'all' ? (
          <a className="adh-all" href="#directory" onClick={e => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            choose('directory', true);
          }}>View all {total} guides <ArrowRight /></a>
        ) : (
          <div className="adh-views" role="group" aria-label="Directory layout">
            <button aria-label="Illustrated view" title="Illustrated view" type="button" aria-pressed={!list} onClick={() => setList(false)}><PanelsTopLeft /></button>
            <button aria-label="Compact list" title="Compact list" type="button" aria-pressed={list} onClick={() => setList(true)}><List /></button>
          </div>
        )}
      </div>
      {!active && popular}
      {paths.map(({ id, label, title, steps }) => (
        <section key={id} id={id} hidden={view !== id} className="adh-path" aria-label={title}>
          <div className="adh-steps">
            <h2>{title}</h2>
            <ol>{steps.map(([url, name, description]) => (
              <li key={url}><a href={url}><strong>{name}<ArrowRight /></strong><span>{description}</span></a></li>
            ))}</ol>
          </div>
          {view === id && <Suspense fallback={<div className="adh-loading" aria-label="Loading sample" />}>
            <Demo key={id} role={label} media={media} />
          </Suspense>}
        </section>
      ))}
      {view === 'all' && children}
      {(active || directory) && groups.map((group, i) => {
        const path = paths[i - 1];
        if (!directory && path?.id !== view) return null;
        return (
          <section key={group.title} className="adh-library">
            <div className="adh-library-title">
              <h2>{path ? 'For ' + group.title.toLowerCase() : group.title}</h2>
              {directory && path && <button type="button" onClick={() => choose(path.id, true)}>{path.label} quickstart <ArrowRight /></button>}
            </div>
            <div className="adh-sections">
              {group.sections.map(section => (
                <div key={section.title}>
                  {section.title && <h3>{section.title}</h3>}
                  {section.items.map(({ url, label }) => <a key={url} href={url}>{label}</a>)}
                </div>
              ))}
            </div>
          </section>
        );
      })}
      {active && <section className="adh-questions">
        <h2>Common questions</h2>
        {active.questions.map(([href, label]) => <a key={href} href={href}>{label}<ArrowRight /></a>)}
      </section>}
    </div>
  );
}
