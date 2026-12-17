'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { SITE_URL } from '@/lib/site';
import { probeMe, sideOf } from '@/lib/me';
import { MAX, saveFeedbackDraft, type FeedbackDraft } from '@/lib/feedback-draft';

// Anyone can compose a message. Only Send checks the session, and only an authenticated
// submission posts the text. Keep the entire dialog excluded from analytics capture.
const TOPICS = [
  { value: 'idea', label: 'Idea' },
  { value: 'bug', label: 'Bug' },
  { value: 'question', label: 'Question' },
  { value: 'other', label: 'Other' },
] as const;

const FACE = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const Eyes = () => (<><path d="M9 9h.01" /><path d="M15 9h.01" /></>);
const MOODS = [
  { value: 'love', label: 'Love it', mouth: <path d="M18 13a6 6 0 0 1-6 5 6 6 0 0 1-6-5h12Z" /> },
  { value: 'good', label: 'Good', mouth: <path d="M8 14s1.5 2 4 2 4-2 4-2" /> },
  { value: 'meh', label: 'Meh', mouth: <path d="M8 15h8" /> },
  { value: 'bad', label: 'Not good', mouth: <path d="M16 16s-1.5-2-4-2-4 2-4 2" /> },
] as const;

/** This page's path for the team, or null when the dashboard would refuse it (encoded or odd characters). */
function pagePath(): string | null {
  const path = window.location.pathname.slice(0, 300);
  return /^\/(?!\/)[^?#%\\]*$/.test(path) ? path : null;
}

// The dashboard's design-system classes, copied as they are (apps/web components/ui/settings/tokens.ts: dsPrimaryBtn,
// dsSecondaryBtn, dsSelect) so this card measures the same as FeedbackDialog: buttons 32 tall at 600, select 40 tall.
const focus = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155dfc] focus-visible:ring-offset-1';
const shadow = 'shadow-[0_1px_1px_rgba(0,0,0,0.04),0_1px_2px_rgba(0,0,0,0.03)]';
const primary = `inline-flex items-center justify-center gap-2 px-3.5 h-8 bg-[#155dfc] hover:bg-[#1249d6] text-white rounded-[6px] text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${focus}`;
const secondary = `inline-flex items-center justify-center h-8 px-3.5 bg-white border border-[#d8dee4] rounded-[6px] text-sm font-semibold text-[#262626] ${shadow} disabled:cursor-not-allowed disabled:opacity-60 ${focus}`;
const select = `w-full h-10 pl-3 pr-9 text-sm text-[#3c4257] bg-white border border-[#d8dee4] rounded-md ${shadow} outline-none transition-colors appearance-none focus:border-[#155dfc] focus:ring-[3px] focus:ring-[#155dfc]/15`;

const Spinner = () => (
  <svg className="h-4 w-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
  </svg>
);
const AlertIcon = () => (
  <svg className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6a7383]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" />
  </svg>
);

type State = 'signed-out' | 'form' | 'sent';

export function FeedbackPopup({ onClose, draft }: { onClose: () => void; draft?: FeedbackDraft }) {
  const ref = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const [state, setState] = useState<State>('form');
  const [topic, setTopic] = useState(draft?.topic ?? '');
  const [message, setMessage] = useState(draft?.message ?? '');
  const [mood, setMood] = useState<string | null>(draft?.mood ?? null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = useRef(onClose);
  done.current = onClose;

  useEffect(() => {
    const dialog = ref.current;
    // React removes the dialog before this cleanup runs, so the browser cannot hand focus back: do it here.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      request.current?.abort();
      dialog?.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    if (state !== 'sent') return;
    const timer = window.setTimeout(() => done.current(), 1500);
    return () => window.clearTimeout(timer);
  }, [state]);

  const text = message.trim();
  const ready = !!topic && !!text && text.length <= MAX && !sending;

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!ready || request.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    const page = pagePath();
    setSending(true);
    setError(null);
    let posting = false;
    const timeout = window.setTimeout(() => {
      if (signal.aborted || request.current !== controller) return;
      controller.abort();
      request.current = null;
      setSending(false);
      setError(posting
        ? 'We couldn’t confirm delivery. Your feedback may have been sent.'
        : 'The account check timed out. Try again.');
    }, 10_000);
    signal.addEventListener('abort', () => window.clearTimeout(timeout), { once: true });
    try {
      const answer = await probeMe(signal);
      if (signal.aborted || page !== pagePath()) return;
      if (answer.kind === 'anonymous') return setState('signed-out');
      if (answer.kind === 'unavailable') return setError('Could not check your account. Try again.');
      posting = true;
      const response = await fetch('/api/feedback', {
        signal,
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, message: text, mood, side: sideOf(answer.me), page }),
      });
      if (signal.aborted) return;
      if (response.ok) return setState('sent');
      if (response.status === 401) return setState('signed-out');
      if (response.status === 403) {
        // A forbidden request can also be unrelated to the reader's session.
        const body = await response.json().catch(() => null);
        if (signal.aborted || page !== pagePath()) return;
        if (body?.error === 'Authentication required') return setState('signed-out');
      }
      setError(
        response.status === 429
          ? 'You have sent a lot of feedback today. Try again tomorrow.'
          : response.status === 400
            ? 'Pick a topic and write up to 2000 characters.'
            : 'Could not send your feedback. Try again.',
      );
    } catch {
      if (!signal.aborted) setError('Could not reach the server. Try again.');
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        if (!signal.aborted) setSending(false);
      }
    }
  }

  const signIn = `${SITE_URL}/login?${new URLSearchParams({ next: pagePath() ?? '/docs' })}`;

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby="feedback-title"
      // Escape closes it, except while a send is on its way; a click on the dimmed page around the card closes it too.
      onCancel={(e) => { e.preventDefault(); if (!sending) onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget && !sending) onClose(); }}
      className="ph-no-capture m-auto w-[calc(100%-32px)] max-w-[440px] rounded-[12px] border border-[#e3e8ee] bg-white p-0 text-left text-[#262626] shadow-[0_12px_32px_rgba(16,24,40,0.16)] backdrop:bg-[rgba(16,24,40,0.4)] max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
    >
      <div className="relative p-6">
        <button type="button" onClick={onClose} disabled={sending} aria-label="Close" className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[#6a7383] hover:bg-[#f1f3f5] hover:text-[#262626] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155dfc]">
          <svg {...FACE} width={16} height={16}><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
        {/* Not an <h2>: docs heading styles (22 px) must never reach the card's 16 px title. */}
        <div id="feedback-title" role="heading" aria-level={2} className="m-0 text-base font-semibold leading-6 tracking-normal text-[#262626]">Send feedback</div>
        <p className="mb-4 mt-1 text-[13px] leading-5 text-[#6a7383]">The team reads every message and may reply by email.</p>

        {state === 'signed-out' && (
          <div className="flex flex-col gap-4">
            <p role="status" className="m-0 text-[14px] leading-5 text-[#425466]">Sign in to send your feedback. Your draft stays in this tab.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setState('form')} className={secondary}>Edit</button>
              <a href={signIn} target="_blank" rel="noopener noreferrer" className={`${primary} no-underline`}
                onClick={event => {
                  // Keep this tab open if another origin or unavailable storage prevents restoration.
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  if (!saveFeedbackDraft({ topic, message, mood })) return;
                  event.preventDefault();
                  window.location.assign(signIn);
                }}>Sign in</a>
            </div>
          </div>
        )}

        {state === 'sent' && <p role="status" className="py-6 text-[14px] text-[#262626]">Thanks. Your feedback is with the team.</p>}

        {state === 'form' && (
          <form onSubmit={send} className="flex flex-col gap-3">
            <div className="relative">
              <select disabled={sending} aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)} required className={select}>
                <option value="" disabled>Pick a topic</option>
                {TOPICS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              <svg className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9aa1ad]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
            <textarea
              disabled={sending}
              aria-label="Your feedback"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={MAX}
              rows={5}
              placeholder="What works, what doesn't, what you'd like to see."
              className="w-full resize-y rounded-[6px] border border-[#d8dee4] bg-white px-3 py-2 text-[14px] leading-5 text-[#262626] outline-none placeholder:text-[#8792a2] focus:border-[#155dfc] focus:ring-[3px] focus:ring-[#155dfc]/15"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="radiogroup" aria-label="How does Affitor feel?" className="flex items-center gap-1">
                {MOODS.map((m) => {
                  const picked = mood === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      disabled={sending}
                      role="radio"
                      aria-checked={picked}
                      aria-label={m.label}
                      title={m.label}
                      // A second click on the picked face clears it: the face is optional.
                      onClick={() => setMood(picked ? null : m.value)}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border focus:outline-none focus-visible:ring-2 focus-visible:ring-[#155dfc] ${picked ? 'border-[#155dfc] bg-[#eff5ff] text-[#155dfc]' : 'border-transparent text-[#6a7383] hover:bg-[#f1f3f5] hover:text-[#262626]'}`}
                    >
                      <svg {...FACE}><circle cx="12" cy="12" r="10" />{m.mouth}<Eyes /></svg>
                    </button>
                  );
                })}
              </div>
              {message.length > 0 && <span className="text-xs tabular-nums text-[#6a7383]" aria-hidden="true">{message.length}/{MAX}</span>}
            </div>
            {/* Neutral, never red (AFFITOR-DESIGN §1.4). */}
            {error && (
              <p role="alert" className="m-0 inline-flex items-start gap-1.5 text-[13px] text-[#262626]">
                <AlertIcon />
                {error}
              </p>
            )}
            <div className="mt-2 flex justify-end gap-2">
              <button type="button" onClick={onClose} disabled={sending} className={secondary}>Cancel</button>
              <button type="submit" disabled={!ready} className={primary}>
                {sending && <Spinner />}
                Send
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
