'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDownToLine, Building2, CalendarDays, ChevronDown, CodeXml, FileText, LayoutGrid, Rss, UserRound } from 'lucide-react';

const AUDIENCES = [
  ['', 'All updates', LayoutGrid],
  ['brands', 'Brands', Building2],
  ['partners', 'Partners', UserRound],
  ['developers', 'Developers', CodeXml],
] as const;

type Filter = { for: string; surface: string; month: string };
const all = { for: '', surface: '', month: '' };
const monthName = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

function read(): Filter {
  const q = new URLSearchParams(window.location.search);
  return { for: q.get('for') ?? '', surface: q.get('surface') ?? '', month: q.get('month') ?? '' };
}

const has = (list: string | undefined, value: string) => (list ?? '').split(' ').includes(value);

const matches = (row: HTMLElement, filter: Filter) =>
  (!filter.for || has(row.dataset.for, filter.for)) && (!filter.surface || has(row.dataset.surface, filter.surface));

/** The id in the URL hash, or '' when there is none or it is not valid percent-encoding. */
function hashId() {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return '';
  }
}

/**
 * The index list with its filters. Every entry is in the static HTML; ?for=<audience> and
 * ?surface=<surface> filter in place, then the first `pageSize` matches show and
 * "Older updates" reveals the next batch. A month jumps within the matching timeline.
 */
export function ChangelogList({ months, surfaces, pageSize, children }: { months: string[]; surfaces: Record<string, string>; pageSize: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const nextBatch = useRef<HTMLElement | null>(null);
  const [navigation, setNavigation] = useState<{ filter: Filter; target?: HTMLElement; offset?: number }>({ filter: all });
  const { filter } = navigation;
  const [readingMonth, setReadingMonth] = useState(months[0] ?? '');
  const [available, setAvailable] = useState(() => new Set(months));
  const [matched, setMatched] = useState<number | null>(null);
  const [limit, setLimit] = useState(pageSize);

  const sync = useCallback(() => {
    const root = ref.current;
    if (!root) return;
    const next = read();
    const rows = [...root.querySelectorAll<HTMLElement>('.cl-row')].filter(row => matches(row, next));
    const choices = new Set(rows.map(row => row.dataset.month ?? ''));
    if (!choices.has(next.month)) next.month = '';
    const hash = hashId();
    // The unique day id may belong to a filtered-out post. Land on the first matching post that day.
    const dateIndex = hash ? rows.findIndex(row => row.dataset.date === hash) : -1;
    const index = dateIndex >= 0 ? dateIndex : rows.findIndex(row => row.dataset.month === next.month);
    const target = rows[index];

    setAvailable(choices);
    const entry = window.history.state?.changelog;
    const saved = entry?.url === window.location.href ? entry : undefined;
    const offset = saved?.offset;
    if (saved?.expanded) {
      root.querySelectorAll<HTMLDetailsElement>('details.cl-row-actions').forEach(details => {
        const story = details.parentElement?.querySelector<HTMLAnchorElement>('.cl-story');
        details.open = saved.expanded.includes(story?.pathname);
      });
    }
    setNavigation({ filter: next, target, offset });
    setMatched(rows.length);
    // Keep newer posts above the jump, with a finite batch before the footer.
    // Back restores the same page boundary, even after scrolling to a different month.
    setLimit(saved?.limit ?? Math.max(0, index) + pageSize);
  }, [pageSize]);

  useEffect(() => {
    sync();
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, [sync]);

  useEffect(() => {
    let count = 0;
    ref.current?.querySelectorAll<HTMLElement>('.cl-row').forEach(row => {
      row.hidden = !matches(row, filter) || ++count > limit;
    });
    // New rows precede the button in tab order. Resume reading at the first of them.
    const first = nextBatch.current;
    nextBatch.current = null;
    if (first && !first.hidden) {
      first.scrollIntoView({ block: 'start' });
      first.querySelector<HTMLAnchorElement>('.cl-story')?.focus({ preventScroll: true });
    }
  }, [filter, limit]);

  // Only navigation initiates a jump, after the target row has become visible.
  useEffect(() => {
    const { target, offset } = navigation;
    if (!target && offset == null) return;
    const frame = requestAnimationFrame(() => {
      if (offset != null) window.scrollTo(0, offset);
      else target?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [navigation]);

  // Reading a different month must never trigger a jump or push a history entry.
  useEffect(() => {
    const root = ref.current;
    const bar = root?.querySelector<HTMLElement>('.cl-bar');
    if (!root || !bar || matched === null) return;
    const rows = [...root.querySelectorAll<HTMLElement>('.cl-row:not([hidden])')];
    const starts = rows.filter((row, i) => row.dataset.month !== rows[i - 1]?.dataset.month);
    let lastMonth = '';
    let frame = 0;
    const update = () => {
      frame = 0;
      const edge = bar.getBoundingClientRect().bottom + 48;
      // The oldest entry can be too short to reach the toolbar.
      const atEnd = window.scrollY > 0 &&
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      const current = atEnd ? starts.at(-1) : starts.findLast(row => row.getBoundingClientRect().top <= edge);
      const month = (current ?? starts[0])?.dataset.month ?? '';
      if (month === lastMonth && month) return;
      lastMonth = month;
      setReadingMonth(month);
      if (!month) return;

      // Preserve the clean index and date links until the reader crosses a month.
      const url = new URL(window.location.href);
      const date = hashId();
      const anchor = date && rows.find(row => row.dataset.date === date);
      const linkedMonth = url.searchParams.get('month');
      if (!linkedMonth && month === (anchor || starts[0])?.dataset.month) return;
      if (anchor && anchor.dataset.month !== month) url.hash = '';
      url.searchParams.set('month', month);
      if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
    };
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const resize = new ResizeObserver(() => {
      root.style.setProperty('--cl-bar-height', bar.offsetHeight + 'px');
      schedule();
    });
    resize.observe(bar);
    resize.observe(root);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      resize.disconnect();
    };
  }, [filter, limit, matched]);

  // A filter change after a jump should stay in the month now on screen when possible.
  const currentFilter = filter.month || readingMonth !== available.values().next().value
    ? { ...filter, month: readingMonth } : filter;

  // Save this history entry only. Opening a shared URL still starts at its month.
  function rememberPosition() {
    const expanded = [...ref.current!.querySelectorAll<HTMLAnchorElement>('.cl-card:has(details[open]) .cl-story')]
      .map(link => link.pathname);
    const changelog = { url: window.location.href, offset: window.scrollY, limit, expanded };
    window.history.replaceState({ ...window.history.state, changelog }, '');
  }

  function go(next: Filter) {
    rememberPosition();
    const keepMonth = next.month && [...ref.current!.querySelectorAll<HTMLElement>('.cl-row')]
      .some(row => row.dataset.month === next.month && matches(row, next));
    const q = new URLSearchParams(window.location.search);
    for (const key of ['for', 'surface', 'month']) q.delete(key);
    if (next.for) q.set('for', next.for);
    if (next.surface) q.set('surface', next.surface);
    if (keepMonth) q.set('month', next.month);
    const s = q.toString();
    window.history.pushState(null, '', s ? `?${s}` : window.location.pathname);
    sync();
    if (!keepMonth) ref.current?.scrollIntoView({ block: 'start' });
  }

  function showOlder() {
    const hidden = ref.current?.querySelectorAll<HTMLElement>('.cl-row[hidden]');
    nextBatch.current = Array.from(hidden ?? []).find(row => matches(row, filter)) ?? null;
    setLimit(n => n + pageSize);
  }

  function jumpToFooter() {
    const footer = ref.current?.closest('.cl-shell')?.querySelector('footer');
    footer?.scrollIntoView({ block: 'start' });
    footer?.querySelector('a')?.focus({ preventScroll: true });
  }

  return (
    <div ref={ref} className="cl-list" onClickCapture={event => {
      if ((event.target as Element).closest('a.cl-story, a.cl-more')) rememberPosition();
    }}>
      <div className="cl-bar">
        <div className="cl-filters" role="group" aria-label="Show updates for">
          {AUDIENCES.map(([value, label, Icon]) => (
            <button key={label} type="button" className="cl-chip" aria-pressed={filter.for === value} onClick={() => go({ ...currentFilter, for: value })}>
              <Icon />{label}
            </button>
          ))}
        </div>
        <div className="cl-links">
          <label className="cl-month">
            <CalendarDays />
            <select aria-label="Jump to month" value={readingMonth} onChange={e => go({ ...filter, month: e.target.value })}>
              <option value="">Latest</option>
              {months.map(month => (
                <option key={month} value={month} disabled={!available.has(month)}>{monthName.format(new Date(month + '-01T00:00:00Z'))}</option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <a href="/changelog/rss.xml"><Rss />RSS</a>
          <a href="/changelog.md" aria-label="Markdown for agents"><FileText />Markdown</a>
          <button type="button" className="cl-footer-jump" aria-label="Jump to footer" title="Jump to footer" onClick={jumpToFooter}>
            <ArrowDownToLine /><span>Footer</span>
          </button>
        </div>
      </div>
      {filter.surface && surfaces[filter.surface] ? (
        <button type="button" className="cl-chip cl-chip-on" aria-label={`Clear the ${surfaces[filter.surface]} filter`} onClick={() => go({ ...currentFilter, surface: '' })}>
          {surfaces[filter.surface]} ×
        </button>
      ) : null}
      {children}
      {matched === 0 && (
        <p className="cl-empty" role="status">
          No updates match these filters. <button type="button" onClick={() => go(all)}>Clear filters</button>
        </p>
      )}
      {matched !== null && matched > limit ? (
        <button type="button" className="cl-older" onClick={showOlder}>
          Older updates <ChevronDown />
        </button>
      ) : null}
    </div>
  );
}
