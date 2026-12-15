import type { ReactNode } from 'react';
import {
  Blocks, Book, BookOpen, Braces, ChartNoAxesCombined, ChevronRight, CircleDollarSign,
  CircleHelp, CreditCard, FileText, Gift, KeyRound, LifeBuoy, Link2, MousePointerClick,
  Rocket, Route, SquareTerminal, Users, Wallet, type LucideIcon,
} from 'lucide-react';
import { groups, type DocItem } from '@/lib/docs-nav';
import { SITE_URL } from '@/lib/site';
import { AccountMenu } from './account-menu';
import { HeaderTools, MoreMenu, MobileNavigation } from './docs/controls';

const tabs = [
  ['Guides', '/docs'],
  ['Integrations', '/docs/brand/integrations'],
  ['API reference', '/docs/api'],
  ['CLI & AI', '/docs/cli'],
  ['Help', '/docs/help'],
];

const icons: Record<string, LucideIcon> = {
  'All guides': BookOpen, 'How Affitor works': Route, Pricing: CreditCard, 'Common questions': CircleHelp,
  'Program setup': Rocket, 'Manage partners': Users, 'Commissions & billing': CircleDollarSign,
  'Promote a product': Link2, Earnings: Wallet, Tracking: MousePointerClick, Integrations: Blocks,
  'API reference': Braces, 'CLI & AI': SquareTerminal, Glossary: Book, Troubleshooting: LifeBuoy,
  'Get support': LifeBuoy, 'API keys': KeyRound, 'Referral rewards': Gift, Performance: ChartNoAxesCombined,
};

function TopLinks({ url }: { url: string }) {
  const active = url.startsWith('/docs/integrations/') || [tabs[1][1], '/docs/tracking/stripe-payments', '/docs/tracking/connect-stripe'].includes(url) ? 1 :
    /^\/docs\/api(\/|$)/.test(url) ? 2 :
    /^\/docs\/(cli|ai)(\/|$)/.test(url) ? 3 : url.startsWith('/docs/help') || url === '/docs/glossary' ? 4 : 0;
  return (
    <nav aria-label="Docs sections" className="ad-sections">
      {tabs.map(([label, href], i) => (
        <a key={href} href={href} aria-current={i === active ? 'true' : undefined}>{label}</a>
      ))}
    </nav>
  );
}

function DocsHeader({ url }: { url: string }) {
  return (
    <header className="ad-top">
      <MobileNavigation />
      <a href="/docs" className="ad-wordmark"><b>Affitor</b><span>Docs</span></a>
      <TopLinks url={url} />
      <div className="ad-tools">
        <HeaderTools />
        <AccountMenu guest={<a className="ad-signup" href={SITE_URL + '/signup'}>Sign up</a>} />
        <MoreMenu />
      </div>
    </header>
  );
}

function Entry({ item, url, nested }: { item: DocItem; url: string; nested?: boolean }) {
  const Icon = icons[item.label] ?? FileText;
  return (
    <a href={item.url} aria-current={item.url === url ? 'page' : undefined}>
      {!nested && <Icon />}{item.label}
    </a>
  );
}

function DocsSidebar({ url }: { url: string }) {
  return (
    <aside className="ad-left" id="docs-navigation" aria-label="Navigation">
      <nav aria-label="Docs sidebar">
        {groups.map(group => (
          <div key={group.title} className="ad-group">
            <strong>{group.title}</strong>
            {group.sections.map(section => {
              const items = section.items.filter(item => item.url !== '/docs/help/contact');
              if (!items.length) return null;
              if (!section.title) return items.map(item => <Entry key={item.url} item={item} url={url} />);
              const Icon = icons[section.title] ?? BookOpen;
              return (
                <details key={section.title} open={items.some(item => item.url === url)}>
                  <summary><Icon />{section.title}<ChevronRight className="ad-chevron" /></summary>
                  <div>{items.map(item => <Entry key={item.url} item={item} url={url} nested />)}</div>
                </details>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
}

export function DocsShell({ children, url }: { children: ReactNode; url: string }) {
  return <>
    <a href="#docs-content" className="ad-skip">Skip to content</a>
    <DocsHeader url={url} />
    <DocsSidebar url={url} />
    <main id="docs-content" tabIndex={-1}>{children}</main>
  </>;
}
