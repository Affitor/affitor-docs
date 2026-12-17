import { readFileSync } from 'node:fs';
import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();
const docsRedirects = JSON.parse(readFileSync(new URL('./src/config/docs-redirects.json', import.meta.url), 'utf8'));

// Config redirects run before middleware. Let the legacy host resolve its own
// hostname and path in a single hop and keep serving Markdown in place.
const exceptLegacyHost = [{ type: 'host', value: 'docs\\.affitor\\.com' }];
function pageRedirects([source, destination]) {
  const page = destination.split('#')[0];
  return [
    { source, destination, permanent: true, missing: exceptLegacyHost },
    {
      source: `${source}.md`,
      destination: page === '/docs' ? '/docs/index.md' : `${page}.md`,
      permanent: true,
      missing: exceptLegacyHost,
    },
  ];
}

// Docs and blog are proxied at https://affitor.com/docs and /blog (Next
// multi-zone), so build assets must be absolute to a host this app serves or
// /_next/* would resolve against the main app. Production only — VERCEL_ENV-aware
// so preview deployments keep serving their own assets. docs.affitor.com keeps
// serving /_next/* (its middleware only redirects pages).
const isProdDeploy = process.env.VERCEL_ENV
  ? process.env.VERCEL_ENV === 'production'
  : process.env.NODE_ENV === 'production';

/** @type {import('next').NextConfig} */
const config = {
  ...(isProdDeploy && {
    assetPrefix: 'https://docs.affitor.com',
    // assetPrefix covers /_next/static but NOT the /_next/image optimizer that
    // MDX images (compiled to next/image) go through — pin it to the docs host
    // too so those <img> URLs also survive the proxy.
    images: { path: 'https://docs.affitor.com/_next/image' },
  }),
  async rewrites() {
    return [
      { source: '/docs.md', destination: '/llms.md/index' },
      {
        // Machine-readable markdown twin for every page: `<page-url>.md`
        // returns the raw MDX body as text/markdown (Stripe/Vercel pattern).
        // afterFiles by default, so real files in public/ (docs/skill.md) still win.
        source: '/docs/:path*.md',
        destination: '/llms.md/:path*',
      },
      {
        source: '/blog/:path*.md',
        destination: '/llms.md/blog/:path*',
      },
      // The blog index twin.
      { source: '/blog.md', destination: '/llms.md/blog' },
      // affitor.com/changelog (14/10/2026): the index twin and one twin per entry.
      { source: '/changelog.md', destination: '/llms.md/changelog' },
      { source: '/changelog/:slug.md', destination: '/llms.md/changelog/:slug' },
    ];
  },
  async redirects() {
    return [
      ...Object.entries(docsRedirects).flatMap(pageRedirects),
      {
        source: '/',
        missing: exceptLegacyHost,
        destination: '/docs',
        permanent: true,
      },
    ];
  },
};

export default withMDX(config);
