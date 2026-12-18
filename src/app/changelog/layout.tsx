import { entrySlug, formatDay, sortedEntries } from '@/lib/changelog';
import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import { ChangelogShell } from '@/components/changelog/shell';
import { SiteFooter } from '@/components/site-footer';
import '@/components/changelog/changelog.css';
import '../reading.css';

const sans = localFont({ src: '../../components/changelog/fonts/Geist.woff2', weight: '100 900', variable: '--cl-sans' });
const mono = localFont({ src: '../../components/changelog/fonts/GeistMono.woff2', weight: '100 900', variable: '--cl-mono', preload: false });

export default function ChangelogLayout({ children }: { children: ReactNode }) {
  const items = sortedEntries().map(entry => ({
    url: `/changelog/${entrySlug(entry)}`,
    content: entry.title,
    section: formatDay(entry.date),
  }));
  return (
    <div className={`${sans.variable} ${mono.variable}`}>
      <ChangelogShell items={items}>
        <div className="cl">{children}</div>
        <SiteFooter />
      </ChangelogShell>
    </div>
  );
}
