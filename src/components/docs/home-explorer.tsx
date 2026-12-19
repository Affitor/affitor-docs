'use client';

import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, List, PanelsTopLeft } from 'lucide-react';
import type { DemoMedia } from './home-demo';
import { useDocsHash } from './controls';

const Demo = lazy(() => import('./home-demo'));
const paths = [
  {
    id: 'run-a-program', label: 'Brand', title: 'Set up your program',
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
    id: 'earn-as-a-partner', label: 'Partner', title: 'Earn as a partner',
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
    id: 'connect-your-product', label: 'Developer', title: 'Connect your product',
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
type Group = { title: string; sections: { title: string; items: { url: string; label: string }[] }[] };
type Props = { popular: ReactNode; children: ReactNode; media: DemoMedia; groups: Group[] };

export function HomeExplorer({ popular, children, media, groups }: Props) {
  const hash = useDocsHash();
  const [key, topic] = hash.split('/');
  const [list, setList] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = paths.find(p => p.id === key);
  const directory = key === 'directory';
  const view = active?.id ?? (directory ? 'directory' : 'all');
  const section = active && groups.find(g => g.title === active.label + 's')?.sections
    .find(s => encodeURIComponent(s.title) === topic);
  const total = groups.flatMap(group => group.sections.flatMap(section => section.items)).length;
  useEffect(() => {
    if (['workflows', 'explore-affitor'].includes(hash)) {
      document.getElementById(hash)?.scrollIntoView();
    } else if (view !== 'all') {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [hash, view]);

  return (
    <div className="adh-main" data-view={view} data-layout={list && view !== 'all' ? 'list' : 'grid'}>
      <h1 ref={heading} tabIndex={-1}>{section?.title || (active ? active.label + ' guides' : 'Affitor Docs')}</h1>
      {!active && <p className="adh-lead">Run an affiliate program, earn commissions, or connect tracking to your product.</p>}
      <div className="adh-filter" id="directory">
        <h2>{view === 'all' ? 'Get started' : 'Guides'}</h2>
        {view === 'all' ? (
          <a className="adh-all" href="#directory">View all {total} guides <ArrowRight /></a>
        ) : (
          <div className="adh-views" role="group" aria-label="Directory layout">
            <button aria-label="Illustrated view" title="Illustrated view" type="button" aria-pressed={!list} onClick={() => setList(false)}><PanelsTopLeft /></button>
            <button aria-label="Compact list" title="Compact list" type="button" aria-pressed={list} onClick={() => setList(true)}><List /></button>
          </div>
        )}
      </div>
      {view === 'all' && popular}
      {!section && paths.map(({ id, label, title, steps }) => (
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
            {!section && <div className="adh-library-title">
              <h2>{path ? 'For ' + group.title.toLowerCase() : group.title}</h2>
              {directory && path && <button type="button" onClick={() => { location.hash = path.id; }}>{path.label} quickstart <ArrowRight /></button>}
            </div>}
            <div className="adh-sections">
              {(section ? [section] : group.sections).map(set => (
                <div key={set.title}>
                  {!section && set.title && <h3>{set.title}</h3>}
                  {set.items.map(({ url, label }) => <a key={url} href={url}>{label}</a>)}
                </div>
              ))}
            </div>
          </section>
        );
      })}
      {active && !section && <section className="adh-questions">
        <h2>Common questions</h2>
        {active.questions.map(([href, label]) => <a key={href} href={href}>{label}<ArrowRight /></a>)}
      </section>}
    </div>
  );
}
