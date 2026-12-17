'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowUpRight, Check, Copy, X } from 'lucide-react';

type Role = 'Brand' | 'Partner' | 'Developer';
type Capture = { src: string; width: number; height: number };
type Shot = { desktop: Capture; mobile: Capture; alt: string };
export type DemoMedia = Record<'partners' | 'balance' | 'history', Shot>;

const views = {
  Brand: ['Revenue', 'Partners'],
  Partner: ['Balance', 'History'],
  Developer: ['Event chain', 'JSON'],
};
const revenue = [
  ['Matt Donahue', 'MD', 384675], ['Jess K.', 'JK', 261900], ['Dre Porter', 'DP', 147350],
  ['Colleen Walsh', 'CW', 72895], ['kev.park', 'KP', 51900], ['Nina Torres', 'NT', 21725],
] as const;
const response = JSON.stringify({
  verdict: { click: 'attributed', lead: 'attributed', sale: 'attributed' },
  attributed: true,
}, null, 2);
const dollars = new Intl.NumberFormat('en-US', { currency: 'USD', style: 'currency' });
const total = revenue.reduce((sum, entry) => sum + entry[2], 0);

function Revenue() {
  return <>
    <div className="adh-window-head">Partner revenue<small>6 partners</small></div>
    <div className="adh-total">{dollars.format(total / 100)} <small>USD</small></div>
    <div className="adh-bars">
      <div className="adh-axis" aria-hidden="true">{['$4k', '$3k', '$2k', '$1k', '$0'].map(t => <span key={t}>{t}</span>)}</div>
      {revenue.map(([name, initials, amount]) => (
        <div className="adh-bar" key={name} role="img" aria-label={name + ', ' + dollars.format(amount / 100) + ' revenue'}>
          <span style={{ height: amount / 4000 + '%' }} /><small>{initials}</small>
        </div>
      ))}
    </div>
  </>;
}

function TestChain() {
  return <>
    <div className="adh-window-head">Test event chain<small>3 of 3</small></div>
    <code className="adh-endpoint">POST /api/v1/cli/test-event</code>
    {['Click', 'Signup', 'Sale'].map(stage => <div className="adh-event" key={stage}><Check />{stage}<span>attributed</span></div>)}
  </>;
}

function Screenshot({ shot, compact }: { shot: Shot; compact: boolean }) {
  const image = compact ? shot.mobile : shot.desktop;
  return <picture className="adh-photo">
    {!compact && <source media="(max-width: 640px)" srcSet={shot.mobile.src} width={shot.mobile.width} height={shot.mobile.height} />}
    <img alt={shot.alt} src={image.src} width={image.width} height={image.height} />
  </picture>;
}

export default function HomeDemo({ role, media }: { role: Role; media: DemoMedia }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const code = useRef<HTMLElement>(null);
  const [second, setSecond] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState('');
  const brand = role === 'Brand';
  const partner = role === 'Partner';
  const label = views[role][Number(second)];
  const shot = brand && second ? media.partners : partner ? (second ? media.history : media.balance) : null;
  const [href, link] = brand ? ['/docs/brand/performance#compare-partners', 'Read report']
    : partner ? second ? ['/docs/partners/payouts#history', 'Check history'] : ['/docs/partners/payouts#balance', 'Check balance']
      : second ? ['/docs/api/test-event#check-all-three-results', 'Full example'] : ['/docs/api/test-event#start-the-chain', 'Test guide'];

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(''), 2100);
    return () => clearTimeout(id);
  }, [copied]);
  function move(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const target = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - index;
    e.currentTarget.parentElement?.querySelectorAll('button')[target]?.focus();
    setSecond(Boolean(target));
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(response);
      setCopied('Copied');
    } catch {
      if (code.current) {
        const range = document.createRange();
        range.selectNodeContents(code.current);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        setCopied(/Mac/.test(navigator.platform) ? '⌘ C' : 'Ctrl C');
      }
    }
  }
  const render = (large: boolean) => (
    <div className={'adh-window' + (shot ? ' adh-capture' : '')}>
      {shot ? <Screenshot shot={shot} compact={(partner && !second) || !large} /> :
        brand ? <Revenue /> : second ? <pre><code ref={large ? undefined : code}>{response}</code></pre> : <TestChain />}
    </div>
  );
  return (
    <div className="adh-demo" role="group" aria-label={role + ' example'}>
      <div className="adh-toolbar" role="group" aria-label={role + ' view'}>
        {views[role].map((text, i) => <button key={text} type="button" onClick={() => setSecond(Boolean(i))}
          onKeyDown={e => move(e, i)} aria-pressed={Number(second) === i}>{text}</button>)}
      </div>
      <div className="adh-stage">
        {render(false)}
        <button type="button" className="adh-preview" aria-haspopup="dialog" aria-label={'Enlarge ' + label.toLowerCase() + ' example'} onClick={() => { setExpanded(true); dialog.current?.showModal(); }} />
      </div>
      <div className="adh-caption">
        {role === 'Developer' && !second && <span>Simulated events only. No live payment.</span>}
        {role === 'Developer' && second && <button type="button" onClick={copy}><Copy /><span aria-live="polite">{copied || 'Copy JSON'}</span></button>}
        <a href={href}>{link} <ArrowUpRight /></a>
      </div>
      <dialog ref={dialog} className="adh-dialog" onClose={() => setExpanded(false)} aria-label={label + ' example'}
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <button type="button" aria-label="Close example" onClick={() => dialog.current?.close()}><X /></button>
        {expanded && render(true)}
      </dialog>
    </div>
  );
}
