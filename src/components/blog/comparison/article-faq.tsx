import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import defaultMdxComponents from 'fumadocs-ui/mdx';

type Q = ReactElement<{ id?: string; children?: ReactNode }>;

export function ArticleFaq({ id, children }: { id?: string; children: ReactNode }) {
  const items = Children.toArray(children).filter((c) => typeof c !== 'string' || c.trim());
  const isQ = (c: ReactNode) => isValidElement(c) && (c.type === 'h3' || c.type === defaultMdxComponents.h3);
  const first = items.findIndex(isQ);
  const left = first < 0 ? items : items.slice(0, first);
  const qa: { q: Q; a: ReactNode[] }[] = [];
  for (const c of first < 0 ? [] : items.slice(first)) {
    if (isQ(c)) qa.push({ q: c as Q, a: [] });
    else qa[qa.length - 1].a.push(c);
  }

  return (
    <section id={id} className="blog-faq">
      {left}
      {qa.map(({ q, a }, i) => (
        <details key={q.props.id ?? i} id={q.props.id}>
          <summary><h3>{q.props.children}</h3></summary>
          {a}
        </details>
      ))}
    </section>
  );
}
