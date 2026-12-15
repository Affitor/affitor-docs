import {
  ArrowRight, ArrowUpRight, Banknote, Building2, ChartNoAxesCombined, CirclePercent,
  CodeXml, LayoutGrid, Link2, PanelsTopLeft, Server, Store, Terminal, UserRound,
  UserRoundCheck, Wallet, Waypoints, type LucideIcon,
} from 'lucide-react';
import metadata from '../../../content/docs-v2/meta.json';
import { Spot, type SpotName } from './spot';
import { HomeExplorer } from './home-explorer';
import './home.css';

type GuideCard = [SpotName, LucideIcon, string, string, string, string?];

const popular: GuideCard[] = [
  ['start-guide', Building2, '/docs/brand/quickstart', 'Launch a program', 'Set your commission and welcome your first partners.', 'Brand'],
  ['become-a-partner', UserRound, '/docs/partners', 'Become a partner', 'Find a program and share your first referral link.', 'Partner'],
  ['tracking', CodeXml, '/docs/tracking', 'Set up tracking', 'Connect a click to a signup and a paid order.', 'Developer'],
  ['mcp-server', Waypoints, '/docs/ai/mcp', 'MCP server', 'Connect an AI tool and choose what it can access.', 'All roles'],
];

const topics: GuideCard[] = [
  ['commission-rules', CirclePercent, '/docs/brand/commission-rules', 'Commission rules', 'Set rates and choose how long rewards last.'],
  ['applications', UserRoundCheck, '/docs/brand/partners', 'Applications', 'Review partners before they share your offer.'],
  ['performance', ChartNoAxesCombined, '/docs/brand/performance', 'Performance', 'Compare clicks, revenue and commissions.'],
  ['partner-payouts', Wallet, '/docs/brand/payouts', 'Partner payouts', 'Review an invoice and see when funds clear.'],
  ['marketplace', Store, '/docs/partners/join', 'Marketplace', 'Find a program that fits your audience.'],
  ['referral-links', Link2, '/docs/partners/links', 'Referral links', 'Create a link for each channel you use.'],
  ['programs', LayoutGrid, '/docs/partners/dashboard', 'Your programs', 'Check applications and track your earnings.'],
  ['withdrawals', Banknote, '/docs/partners/payouts', 'Withdrawals', 'Read your balance and request a transfer.'],
  ['stripe-payments', PanelsTopLeft, '/docs/tracking/stripe-payments', 'Stripe payments', 'Choose how to report each payment.'],
  ['server-tracking', Server, '/docs/tracking/server', 'Server tracking', 'Send a purchase from your backend.'],
  ['api-reference', CodeXml, '/docs/api', 'API reference', 'Find request fields and response examples.'],
  ['command-line', Terminal, '/docs/cli', 'Command line', 'Test a referral from your terminal.'],
];

function Cards({ items, label }: { items: GuideCard[]; label: string }) {
  return <div className="adh-cards" role="group" aria-label={label}>
    {items.map(([art, Icon, url, title, description, role]) => (
      <a key={art} className={role ? 'popular-card' : 'explore-card'} href={url}>
        <div className="adh-art">
          <span><Icon aria-hidden="true" />{role}</span>
          <Spot name={art} />
        </div>
        <div className="adh-label">
          <strong>{title}<ArrowUpRight aria-hidden="true" /></strong>
          <p>{description}</p>
        </div>
      </a>
    ))}
  </div>;
}

export function ExploreGrid() {
  const { partners, balance, history } = metadata.media;
  const groups = metadata.groups.map(({ title, sections }) => ({
    title, sections: sections.map(section => ({
      title: section.title,
      items: section.items.map(({ url, label }) => ({ url, label })),
    })),
  }));
  return (
    <HomeExplorer groups={groups} media={{ partners, balance, history }}
      popular={<Cards items={popular} label="Popular guides" />}>
      <section className="adh-explore" id="explore-affitor">
        <h2><a href="#explore-affitor">Explore Affitor</a></h2>
        <Cards items={topics} label="Explore Affitor" />
        <nav className="adh-shortcuts" aria-label="Developer shortcuts">
          <a href="/docs/api/sdks">Use an SDK <ArrowRight /></a>
          <a href="/docs/ai/connect">Connect an AI tool <ArrowRight /></a>
          <a href="/docs/brand/api-keys">Get an API key <ArrowRight /></a>
        </nav>
      </section>
    </HomeExplorer>
  );
}

export function WorkflowTable() {
  return (
    <section id="workflows" className="adh-workflows">
      <h2><a href="#workflows">Follow a workflow</a></h2>
      <div className="adh-table">
        <table aria-label="Follow a workflow">
          <thead><tr><th scope="col">I want to…</th><th scope="col">Start here</th><th scope="col">Check the result</th></tr></thead>
          <tbody>
            <tr>
              <th scope="row">Prove my integration works</th>
              <td><a href="/docs/api/test-event">Send a test chain</a></td>
              <td><a href="/docs/api/readiness">Check readiness</a> and review any remaining steps.</td>
            </tr>
            <tr>
              <th scope="row">Find a missing commission</th>
              <td><a href="/docs/tracking/diagnostics">Trace the referral</a></td>
              <td><a href="/docs/api/track-sale#response">Read the sale response</a> before retrying.</td>
            </tr>
            <tr>
              <th scope="row">Understand a payment</th>
              <td><a href="/docs/brand/commissions">Follow a commission</a></td>
              <td><a href="/docs/partners/payouts#history">Check the withdrawal status</a> if you’re the recipient.</td>
            </tr>
            <tr>
              <th scope="row">Introduce a brand to Affitor</th>
              <td><a href="/docs/partners/links#refer-a-brand-to-affitor">Get a referral link for Affitor</a></td>
              <td><a href="/docs/partners/referral-rewards">Look up referral rewards</a>.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>New to affiliate programs? <a href="/docs/how-it-works">See an example from first click to payout</a>. If something went wrong, <a href="/docs/help">find a fix</a>.</p>
    </section>
  );
}
