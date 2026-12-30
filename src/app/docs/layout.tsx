import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import './docs.css';
import './help.css';
import '../reading.css';

const sans = localFont({ src: '../fonts/Geist.woff2', weight: '100 900', variable: '--docs-sans', display: 'swap' });
const mono = localFont({ src: '../fonts/GeistMono.woff2', weight: '100 900', variable: '--docs-mono', display: 'swap', preload: false });

export default function Layout({ children }: { children: ReactNode }) {
  return <div className={['ad', sans.variable, mono.variable].join(' ')}>{children}</div>;
}
