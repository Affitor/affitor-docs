import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { contextFor, groups, guides, type DocItem } from '@/lib/docs-nav';
import { SITE_URL } from '@/lib/site';
import { AccountMenu } from './account-menu';
import { ResumeHelp } from './docs/resume-help';
import { Breadcrumb, DocsSearch, MobileNavigation, MoreMenu, RoleLinks, ThemeToggle } from './docs/controls';

const suggestions = ['30', '53', '43', '42', '18', '09', '54', '48'].flatMap(id => {
  const item = guides.find(guide => guide.id === id);
  if (!item) return [];
  const { group, section } = contextFor(item.url);
  return [{ url: item.url, content: item.title, section: [group?.title, section?.title].filter(Boolean).join(' / ') }];
});

function Entry({ item, url }: { item: DocItem; url: string }) {
  return <a href={item.url} aria-current={item.url === url ? 'page' : undefined}>{item.label}</a>;
}

function DocsSidebar({ url, group }: { url: string; group?: string }) {
  return (
    <aside className="ad-left" id="docs-navigation" aria-label="Navigation">
      <nav aria-label="Docs sidebar" className="ad-branch">
        {groups.map(group => (
          <div key={group.title} className="ad-group">
            <strong>{group.title}</strong>
            {group.sections.map(section => {
              const items = section.items.filter(item => item.url !== '/docs/help/contact' && item.url !== '/docs/help');
              if (!items.length) return null;
              if (!section.title) return items.map(item => <Entry key={item.url} item={item} url={url} />);
              return (
                <details key={section.title} open={items.some(item => item.url === url)}>
                  <summary>{section.title}<ChevronRight className="ad-chevron" /></summary>
                  <div>{items.map(item => <Entry key={item.url} item={item} url={url} />)}</div>
                </details>
              );
            })}
          </div>
        ))}
      </nav>
      <RoleLinks group={group} />
    </aside>
  );
}

export function DocsShell({ children, url, title, parent }: { children: ReactNode; url: string; title?: string; parent?: { label: string; href: string } }) {
  const help = url === '/docs/help' || url.startsWith('/docs/help/');
  const { group, section } = contextFor(url);
  return <>
    <a href="#docs-content" className="ad-skip">Skip to content</a>
    <header className="ad-top">
      <div className="ad-brand">
        <MobileNavigation />
        <a href="/docs" className="ad-wordmark"><b>Affitor</b><span>Docs</span></a>
        <DocsSearch suggestions={suggestions} />
      </div>
      <Breadcrumb parent={parent} group={help ? 'Help' : group?.title} section={section?.title}
        sections={url === '/docs' ? groups.flatMap(g => g.sections.map(s => s.title).filter(Boolean)) : undefined}
        title={url === '/docs/help' ? 'Help' : url === '/docs' ? undefined : title || 'Page not found'} />
      <div className="ad-tools">
        <ThemeToggle />
        <AccountMenu guest={<a className="ad-signup" href={SITE_URL + '/signup'}>Sign up</a>} />
        <MoreMenu />
      </div>
    </header>
    <DocsSidebar url={url} group={help ? 'Help' : group?.title} />
    <main id="docs-content" tabIndex={-1}>{!help && <ResumeHelp />}{children}</main>
  </>;
}
