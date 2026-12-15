import {
  ArrowLeft, ArrowRight, Boxes, Building2, ChartNoAxesCombined, ChevronDown, CodeXml,
  Globe, LayoutDashboard, Plug, Store, Terminal, UserRound,
} from 'lucide-react';
import { CopyLink } from './copy-link';
import { Media, Still } from './media';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { renderInlineMarkdown } from '@/components/mdx/inline-markdown';
import { bullets, entryMedia, leadMedia, capitalize, entrySlug, entryUrl, formatDay, mediaDir, surfaceLabel, type Entry, type MdNode } from '@/lib/changelog';

/** Inline MDAST (text, code, bold, italic, links) to React, for the digest preview. */
function inline(nodes: MdNode[]): ReactNode[] {
  return nodes.map((node, i) => {
    const kids = node.children ? inline(node.children) : node.value;
    if (node.type === 'inlineCode') return <code key={i}>{node.value}</code>;
    if (node.type === 'strong') return <strong key={i}>{kids}</strong>;
    if (node.type === 'emphasis') return <em key={i}>{kids}</em>;
    if (node.type === 'link') return <a key={i} href={node.url}>{kids}</a>;
    return <span key={i}>{kids}</span>;
  });
}

const tagIcons = {
  brands: Building2, partners: UserRound, developers: CodeXml,
  dashboard: LayoutDashboard, marketplace: Store, tracking: ChartNoAxesCombined,
  api: Globe, sdk: Boxes, cli: Terminal, mcp: Plug,
};

export function typeLabel(type: Entry['type']) {
  if (type === 'digest') return 'Improvements';
  if (type === 'feature') return 'New feature';
  if (type === 'breaking') return 'Breaking change';
  return capitalize(type);
}

export function Chips({ entry }: { entry: Entry }) {
  return (
    <nav className="cl-tags" aria-label="Related updates">
      {entry.version && <span>{entry.version}</span>}
      {entry.audience.map(a => {
        const Icon = tagIcons[a];
        return (
          <a key={a} href={`/changelog?for=${a}`} aria-label={`Updates for ${a}`}>
            <Icon />{capitalize(a)}
          </a>
        );
      })}
      {entry.surfaces.map(s => {
        const Icon = tagIcons[s];
        return (
          <a key={s} href={`/changelog?surface=${s}`}
            aria-label={`${surfaceLabel(s)} updates`}>
            <Icon />{surfaceLabel(s)}
          </a>
        );
      })}
    </nav>
  );
}

export function AdjacentUpdate({ entry, newer = false }: { entry: Entry; newer?: boolean }) {
  return (
    <Link className={newer ? 'cl-next' : 'cl-prev'} href={`/changelog/${entrySlug(entry)}`} rel={newer ? 'next' : 'prev'}>
      <span>
        {newer ? <ArrowRight /> : <ArrowLeft />}
        {newer ? 'Next' : 'Previous'}
        <time dateTime={entry.date}>{formatDay(entry.date)}</time>
      </span>
      <strong>{entry.title}</strong>
    </Link>
  );
}

export function actionText(entry: Entry) {
  const by = entry.action?.by ? ` by ${formatDay(entry.action.by)}` : '';
  return `Action required${by}`;
}

/** Prefer a real product shot. Older posts may only have a banner or Markdown image. */
function Preview({ entry, raw }: { entry: Entry; raw: string }) {
  const lead = leadMedia(raw);
  if (lead) return <Media {...lead} />;
  if (entry.banner) return <Media src={`${mediaDir(entrySlug(entry))}/banner.png`} alt={entry.title} />;

  const first = entryMedia(entry, raw).images[0];
  if (typeof first?.src !== 'string') return null;
  return <Still src={new URL(first.src).pathname} alt={String(first.alt || entry.title)} />;
}

/** One index row: date rail + card. `anchor` marks the first card of a day (old #YYYY-MM-DD links). */
export async function Card({ entry, pinned, anchor }: { entry: Entry; pinned: boolean; anchor: boolean }) {
  const slug = entrySlug(entry);
  const href = `/changelog/${slug}`;
  const raw = await entry.getText('raw');
  const list = entry.type === 'digest' ? await bullets(entry) : [];

  return (
    <section
      className="cl-row"
      id={anchor ? entry.date : undefined}
      data-date={entry.date}
      data-month={entry.date.slice(0, 7)}
      data-for={entry.audience.join(' ')}
      data-surface={entry.surfaces.join(' ') || undefined}
    >
      <div className="cl-rail">
        <div className="cl-stamp">
          <time dateTime={entry.date}>{entry.draft ? 'This week' : formatDay(entry.date)}</time>
          <span className="cl-tag cl-tag-type">{typeLabel(entry.type)}</span>
          <CopyLink url={entryUrl(entry)} />
        </div>
      </div>
      <article className="cl-card">
        {pinned ? <div className="cl-pin">Pinned until the deadline</div> : null}
        <Link className="cl-story" href={href}>
          <h2>{entry.title}</h2>
          <p className="cl-lede">{entry.description}</p>
        </Link>
        {entry.action ? (
          <div className="cl-action-line">
            {actionText(entry)}: {renderInlineMarkdown(entry.action.what)}
          </div>
        ) : null}
        <Preview entry={entry} raw={raw} />
        {list.length > 0 && (
          <details className="cl-row-actions">
            <summary>Highlights <ChevronDown /></summary>
            <ul className="cl-peek">
              {list.slice(0, 3).map((item, i) => (
                <li key={i}>{inline(item)}</li>
              ))}
            </ul>
            {list.length > 3 && <Link className="cl-more" href={href}>{list.length - 3} more</Link>}
          </details>
        )}
      </article>
    </section>
  );
}
