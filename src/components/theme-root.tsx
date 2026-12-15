'use client';

import type { ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

const RootProvider = dynamic(() => import('fumadocs-ui/provider/next').then(m => m.RootProvider));

// Blog and changelog retain their existing provider. Docs owns its search and color mode.
export function ThemeRoot({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === '/docs' || path.startsWith('/docs/')) return children;
  return (
    // Under /docs so it rides the affitor.com/docs zone rewrite: /api/* on affitor.com
    // belongs to the main app.
    <RootProvider search={{ options: { api: '/docs/api/search' } }} theme={{ defaultTheme: 'light', forcedTheme: 'light', enableSystem: false }}>
      {children}
    </RootProvider>
  );
}
