'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { FileText, Search, X } from 'lucide-react';
import './finder.css';

export type SearchItem = { url: string; content: string; section?: string };
type Props = { close: () => void; items?: SearchItem[]; suggestions?: SearchItem[] };

export default function Finder({ close, items, suggestions = [] }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<SearchItem[]>([]);
  const [active, select] = useState(0);
  const [message, setMessage] = useState('');
  const term = query.trim().toLowerCase();
  const label = items ? 'Search changelog' : 'Search docs';
  const results = items
    ? items.filter(item => term.split(/\s+/).every(word =>
      [item.content, item.section, item.url].join(' ').toLowerCase().includes(word))).slice(0, term ? 12 : 8)
    : term ? matches : suggestions;
  const heading = term ? 'Results' : items ? 'Latest updates' : 'Suggested';
  useEffect(() => {
    const box = dialog.current!;
    box.showModal();
    box.querySelector('input')?.focus();
    return () => box.close();
  }, []);
  useEffect(() => {
    if (items || !term) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/docs/api/search?query=' + encodeURIComponent(term), { signal: request.signal });
        if (!res.ok) throw Error();
        const data: SearchItem[] = await res.json();
        if (request.signal.aborted) return;
        const urls = new Set<string>();
        const rows = data.filter(r => {
          const page = r.url.split('#')[0];
          if (!/^\/docs(?:\/|$)/.test(page) || urls.has(page)) return false;
          urls.add(page);
          return true;
        }).slice(0, 12);
        setMessage('');
        setMatches(rows);
      } catch { if (!request.signal.aborted) setMessage('Search is unavailable. Try again.'); }
    }, 120);
    return () => { request.abort(); clearTimeout(timer); };
  }, [term, items]);
  function update(value: string) {
    setQuery(value);
    select(0);
    if (!items && value.trim().toLowerCase() !== term) {
      setMatches([]);
      setMessage(value.trim() ? 'Searching…' : '');
    }
    dialog.current?.querySelector('[role=listbox]')?.scrollTo(0, 0);
  }
  return <dialog ref={dialog} className="ad-finder" aria-label={label} onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div>
      <div className="ad-findbar">
        <Search />
        <input role="combobox" aria-label={label} placeholder={label + '…'} value={query}
          autoComplete="off" aria-autocomplete="list" aria-controls={listId} aria-expanded="true"
          aria-activedescendant={results[active] ? listId + '-' + active : undefined}
          onChange={e => update(e.target.value)}
          onKeyDown={e => {
            if (!results.length || e.nativeEvent.isComposing) return;
            if (e.key === 'Enter' && results[active]) { location.assign(results[active].url); close(); }
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            e.preventDefault();
            const index = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
            select(index);
            dialog.current?.querySelectorAll('[role=option]')[index]?.scrollIntoView({ block: 'nearest' });
          }} />
        {query && <button aria-label="Clear search" onClick={() => {
          update(''); dialog.current?.querySelector('input')?.focus();
        }}><X /></button>}
        <button aria-label="Close search" onClick={close}>Esc</button>
      </div>
      <div className="ad-find-label">{heading}</div>
      <div id={listId} role="listbox" aria-label={heading}>
        {results.map((r, i) =>
          <a key={r.url} href={r.url} tabIndex={-1} role="option" id={listId + '-' + i}
            onClick={close} onPointerMove={() => select(i)} aria-selected={active === i}>
            <FileText />
            <span>{r.content.replace(/<\/?mark>/gi, '').slice(0, 125)}<small>{r.section || r.url}</small></span>
            {i === active && <span aria-hidden="true">↵</span>}
          </a>)}
      </div>
      {!results.length && <p role="status">{message || 'No results. Try a different term.'}</p>}
      <div className="ad-find-keys">↑ ↓ Navigate　 ↵ Open　 Esc Close</div>
    </div>
  </dialog>;
}
