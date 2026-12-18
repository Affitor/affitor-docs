import { Fragment } from 'react';

// Editorial order and short labels for the feed only. Full titles stay in the article and its metadata.
export const covers: Record<string, { title: string; logos?: string[] }> = {
  'how-to-start-saas-affiliate-program': { title: "How to start a SaaS affiliate program" },
  'partner-marketing-saas': { title: "Partner marketing for small SaaS teams" },
  'stripe-affiliate-program': { title: "Eight affiliate tracking tools for Stripe", logos: ['logos/stripe-256.png'] },
  'how-to-get-first-customers-saas': { title: "How to find your first customers for an AI SaaS" },
  'dub-vs-partnerstack': { title: "Dub vs PartnerStack", logos: ['logos/dub-logo.svg', 'logos/partnerstack-webclip.png'] },
  'agent-commerce-attribution-layer': { title: "What’s missing from agent commerce?" },
  'lemon-squeezy-shutting-down-alternatives': { title: "Moving your affiliate program off Lemon Squeezy", logos: ['marks/lemonsqueezy.svg'] },
  'affiliate-marketplace-levels': { title: "How to get your program seen on the Affitor Marketplace" },
  'partnerstack-vs-rewardful': { title: "PartnerStack vs Rewardful", logos: ['logos/partnerstack-webclip.png', 'logos/rewardful-icon-rw.png'] },
  'saas-marketing-strategy-no-budget': { title: "How to market your SaaS with no budget" },
  'dub-vs-tolt': { title: "Dub vs Tolt", logos: ['logos/dub-logo.svg', 'logos/tolt-256.png'] },
  'compare': { title: "Compare affiliate software side by side" },
  'firstpromoter-alternatives': { title: "Five alternatives to FirstPromoter", logos: ['logos/firstpromoter-icon-192.avif'] },
  'what-affitor-means': { title: "What Affitor means" },
  'rewardful-alternatives': { title: "Five alternatives to Rewardful", logos: ['logos/rewardful-icon-rw.png'] },
  'firstpromoter-vs-dub': { title: "FirstPromoter vs Dub", logos: ['logos/firstpromoter-icon-192.avif', 'logos/dub-logo.svg'] },
  'best-affiliate-software-saas': { title: "19 affiliate tools for SaaS companies" },
  'rewardful-vs-firstpromoter': { title: "Rewardful vs FirstPromoter", logos: ['logos/rewardful-icon-rw.png', 'logos/firstpromoter-icon-192.avif'] },
  'partnerstack-alternatives': { title: "Five alternatives to PartnerStack", logos: ['logos/partnerstack-webclip.png'] },
  'rewardful-vs-dub': { title: "Rewardful vs Dub", logos: ['logos/rewardful-icon-rw.png', 'logos/dub-logo.svg'] },
  'tolt-alternatives': { title: "Five alternatives to Tolt", logos: ['logos/tolt-256.png'] },
  'tolt-vs-rewardful': { title: "Tolt vs Rewardful", logos: ['logos/tolt-256.png', 'logos/rewardful-icon-rw.png'] },
};

export function Cover({ slug, image, banner = false }: { slug: string; image?: string; banner?: boolean }) {
  const preset = covers[slug];
  const className = banner ? 'blog-banner' : 'blog-square';
  if (preset?.logos) {
    return (
      <div className={className + ' blog-logos'} aria-hidden="true">
        {preset.logos.map((file, index) => (
          <Fragment key={file}>
            {index > 0 && <i />}
            <img src={'/blog/' + file} width={60} height={60} alt="" />
          </Fragment>
        ))}
      </div>
    );
  }
  const src = preset ? '/blog/covers/' + slug + (banner ? '-banner.svg' : '-square.svg') : image;
  if (!src) return banner ? null : <div className={className + ' blog-logos'}><img alt="" src="/blog/logos/affitor-icon-blue-on-white.svg" /></div>;
  return <img className={className} src={src} alt="" loading={banner ? 'eager' : 'lazy'} />;
}
