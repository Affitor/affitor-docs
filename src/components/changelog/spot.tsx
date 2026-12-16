// Each illustration inherits the current surface, ink, and accent colors.
const art = {
  'start-guide': <><g transform="translate(6 0) rotate(-9 109 70)"><g opacity=".49"><rect x="39" y="24" width="92" height="70" rx="6" fill="var(--spot-paper, #ffffff)"/></g><rect x="49" y="33" width="92" height="70" rx="6" fill="var(--spot-paper, #ffffff)"/><rect x="59" y="42" width="92" height="70" rx="6" fill="var(--spot-paper, #ffffff)"/><g strokeWidth="2.2" stroke="var(--spot-strong, #344258)"><path d="M72 57h37"/></g><rect x="72" y="68" width="8" height="8" rx="2"/><g stroke="var(--spot-strong, #344258)" transform="translate(74 68)"><path d="m0 3 3 3 6-6"/></g><path d="M87 72h43"/><rect x="72" y="81" width="8" height="8" rx="2"/><g stroke="var(--spot-strong, #344258)" transform="translate(74 81)"><path d="m0 3 3 3 6-6"/></g><path d="M87 85h37"/><rect x="72" y="94" width="8" height="8" rx="2"/><g stroke="var(--spot-strong, #344258)" transform="translate(74 94)"></g><path d="M87 98h31"/></g></>,
};

export type SpotName = keyof typeof art;

export function Spot({ name }: { name: SpotName }) {
  return (
    <svg className="cl-spot" aria-hidden="true" viewBox="0 0 200 135" fill="none"
      stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      {art[name]}
    </svg>
  );
}
