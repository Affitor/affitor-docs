import { renderInlineMarkdown } from './inline-markdown';

type Checks = {
  browser?: string[];
  network?: string[];
  dashboard?: string[];
  ifNotWorking?: string[];
};

// The section heading already describes the check. Keep each result in reading order.
export function VerifySuccess({ browser = [], network = [], dashboard = [], ifNotWorking = [] }: Checks) {
  return <>{[...browser, ...network, ...dashboard, ...ifNotWorking].map((item, i) =>
    <p key={i}>{renderInlineMarkdown(item)}</p>
  )}</>;
}
