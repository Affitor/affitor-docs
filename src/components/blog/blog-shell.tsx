import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import './blog-code.css';
import { BlogNav } from '@/components/blog/blog-nav';
import { SiteFooter } from '@/components/site-footer';

const sans = localFont({ src: '../../app/fonts/Geist.woff2', weight: '100 900', variable: '--docs-sans', display: 'swap' });
const mono = localFont({ src: '../../app/fonts/GeistMono.woff2', weight: '100 900', variable: '--docs-mono', display: 'swap', preload: false });

export function BlogShell({ children }: { children: ReactNode }) {
  return (
    <div className={`blog-shell flex flex-col min-h-screen bg-white dark:bg-fd-background ${sans.variable} ${mono.variable}`}>
      <BlogNav />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
