'use client';

import { lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, CodeXml, Copy, FileText, SquareTerminal, X } from 'lucide-react';
import { CopyForLLM } from '../page-actions';
import { takeFeedbackDraft, type FeedbackDraft } from '@/lib/feedback-draft';

const Feedback = lazy(() => import('../feedback-popup').then(m => ({ default: m.FeedbackPopup })));

function CopyButton({ labelled = false }: { labelled?: boolean }) {
  const [status, setStatus] = useState('Copy');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return <button aria-label={status} title={status} onClick={async event => {
    const pre = event.currentTarget.closest('[data-copy-source]')?.querySelector('pre');
    if (!pre) return;
    try { await navigator.clipboard.writeText(pre.textContent ?? ''); setStatus('Copied'); }
    catch {
      const range = document.createRange();
      range.selectNodeContents(pre);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      setStatus('Press ⌘C or Ctrl+C');
    }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus('Copy'), 1800);
  }}>
    {status === 'Copied' ? <Check /> : <Copy />}
    <span aria-live="polite" className={labelled || status.startsWith('Press ') ? '' : 'sr-only'}>{status}</span>
  </button>;
}

export function CodeBlock({ language, children }: { language: string; children: ReactNode }) {
  return <div className="ad-code" data-copy-source>
    <div><span>{language === 'Bash' ? <SquareTerminal /> : language === 'Text' ? <FileText /> : <CodeXml />}{language}</span><CopyButton /></div>
    {children}
  </div>;
}

function MarkdownDialog({ href, close }: { href: string; close: () => void }) {
  const el = useRef<HTMLDialogElement>(null);
  const [source, setSource] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const dialog = el.current!;
    const request = new AbortController();
    dialog.showModal();
    fetch(href, { signal: request.signal }).then(r => {
      if (!r.ok || !r.headers.get('content-type')?.includes('markdown')) throw Error();
      return r.text();
    }).then(setSource).catch(() => { if (!request.signal.aborted) setFailed(true); });
    return () => { request.abort(); dialog.close(); };
  }, [href]);
  return <dialog className="ad-dialog ad-markdown" ref={el} aria-label="Markdown" onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div data-copy-source>
      <header>Markdown · {href.split('/').pop()}<button onClick={close} aria-label="Close Markdown"><X /></button></header>
      <div className="ad-download"><a href={href} download>Download .md</a>{source && <CopyButton labelled />}</div>
      {source ? <pre>{source}</pre> : <p role="status">{failed ? 'Could not load Markdown.' : 'Loading…'}</p>}
    </div>
  </dialog>;
}

export function PageTools({ href, compact = false }: { href: string; compact?: boolean }) {
  const [open, setOpen] = useState<'markdown' | 'feedback' | null>(null);
  const [helpful, setHelpful] = useState<boolean | null>(null);
  const [draft, setDraft] = useState<FeedbackDraft>();
  useEffect(() => {
    const saved = takeFeedbackDraft();
    if (saved) {
      setDraft(saved);
      setOpen('feedback');
    }
  }, [href]);

  function vote(yes: boolean) {
    setHelpful(yes);
    if (!yes) setOpen('feedback');
    const analytics = (window as Window & {posthog?: {__loaded?: boolean; capture?: (e: string, props: object) => void}}).posthog;
    if (analytics?.__loaded) analytics.capture?.('docs_helpful', { helpful: yes, path: location.pathname });
  }
  return <div className="ad-actions">
    <CopyForLLM href={href} className="ad-action" />
    <a href={href} className="ad-action" onClick={e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      setOpen('markdown');
    }}><FileText />View as Markdown</a>
    {!compact && <><div className="ad-helpful">Was this page helpful?</div>
    {helpful === null ? <div className="ad-vote">
      <button onClick={() => vote(true)}>Yes</button><button onClick={() => vote(false)}>No</button>
    </div> : <div role="status">{helpful ? 'Thanks for letting us know.' : <>Thanks. <button onClick={() => setOpen('feedback')}>Tell us what’s missing</button></>}</div>}</>}
    {open === 'markdown' && <MarkdownDialog href={href} close={() => setOpen(null)} />}
    {open === 'feedback' && <Feedback draft={draft} onClose={() => { setDraft(undefined); setOpen(null); }} />}
  </div>;
}

export function ActiveHeading() {
  useEffect(() => {
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.ad-toc nav a[href^="#"]'));
    const targets = links.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
    let previous = -1;
    let frame = 0;
    const update = () => {
      frame = 0;
      let active = 0;
      targets.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= 112) active = i; });
      if (previous === active) return;
      links[previous]?.removeAttribute('aria-current');
      const link = links[active];
      if (link) {
        link.setAttribute('aria-current', 'location');
        const list = link.parentElement!;
        if (link.offsetTop < list.scrollTop || link.offsetTop + link.offsetHeight > list.scrollTop + list.clientHeight)
          list.scrollTop = link.offsetTop - list.clientHeight / 2;
      }
      previous = active;
    };
    function schedule() { if (!frame) frame = requestAnimationFrame(update); }
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); };
  }, []);
  return null;
}
