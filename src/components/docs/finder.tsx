'use client';

import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

type Result = { url: string; content: string; type: string };

export default function Finder({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [active, select] = useState(0);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const box = dialog.current!;
    box.showModal();
    return () => box.close();
  }, []);
  useEffect(() => {
    const request = new AbortController();
    setResults([]);
    select(0);
    if (!query.trim()) { setMessage(''); return; }
    setMessage('Searching…');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/docs/api/search?query=' + encodeURIComponent(query.trim()), { signal: request.signal });
        if (!res.ok) throw Error();
        const matches: Result[] = await res.json();
        if (request.signal.aborted) return;
        const urls = new Set<string>();
        const rows = matches.filter(r => {
          const page = r.url.split('#')[0];
          if (!page.startsWith('/docs') || urls.has(page)) return false;
          urls.add(page);
          return true;
        }).slice(0, 12);
        setMessage(rows.length ? '' : 'No matching guides. Try a different term.');
        setResults(rows);
      } catch { if (!request.signal.aborted) setMessage('Search is unavailable. Try again.'); }
    }, 120);
    return () => { request.abort(); clearTimeout(timer); };
  }, [query]);
  return <dialog ref={dialog} className="ad-dialog ad-finder" aria-label="Search docs" onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div>
      <header><Search /><input autoFocus aria-label="Search docs" placeholder="Search docs" value={query}
        onChange={e => setQuery(e.target.value)}
        onKeyDown={e => {
          if (!results.length) return;
          if (e.key === 'Enter') { location.assign(results[active].url); close(); }
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          const index = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
          select(index);
          dialog.current?.querySelectorAll('a')[index]?.scrollIntoView({ block: 'nearest' });
        }} /><button aria-label="Close search" onClick={close}><X /></button></header>
      {message && <p role="status">{message}</p>}
      {results.length > 0 && <nav>{results.map((r, i) =>
        <a key={r.url} href={r.url} onClick={close} onMouseMove={() => select(i)} data-active={active === i}>
          {r.content.replace(/<\/?mark>/gi, '').slice(0, 125)}<small>{r.url}</small>
        </a>)}</nav>}
    </div>
  </dialog>;
}
