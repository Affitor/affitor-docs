/**
 * The Help pages (src/components/docs/help-book.json) as data: one entry per topic and article, and
 * the Markdown twin of each. Shared by the app, scripts/gen-llms.js and scripts/check-agent-surface.mjs.
 */
const HELP = '/docs/help';
const link = ({ title, href }) => `[${title}](${href})`;
const cells = (row) => `| ${row.join(' | ')} |`;

export function helpPages({ topics, articles }) {
  return [
    ...Object.entries(topics).map(([key, topic]) => ({
      id: `help/topic/${key}`, title: topic.name, description: topic.description, updated: topic.updated, topic,
    })),
    ...Object.values(articles).map((article) => ({
      id: `help/article/${article.slug}`, title: article.title, description: article.deck, updated: article.updated, article,
    })),
  ];
}

export function helpMarkdown(page, { articles }, media) {
  const { title, topic, article } = page;
  const to = (key) => ({ title: articles[key].title, href: `${HELP}/article/${articles[key].slug}` });
  if (topic) return `# ${title}\n\n${topic.description}\n\n${topic.ids.map((key) => `- ${link(to(key))}`).join('\n')}\n`;
  const sections = article.sections.flatMap((s) => [
    `## ${s.heading}`,
    s.body,
    s.steps.map((step, i) => `${i + 1}. ${step}`).join('\n'),
    s.table && [cells(s.table[0]), cells(s.table[0].map(() => '---')), ...s.table.slice(1).map(cells)].join('\n'),
    s.example && `~~~json\n${JSON.stringify(s.example, null, 2)}\n~~~`,
    s.after,
    ...s.actions.map(link),
    s.image && `![${media[s.image].alt}](${media[s.image].desktop.src})`,
  ]);
  return [
    `# ${title}`, article.intro, ...sections,
    '## Related articles', ...article.related.map((key) => link(to(key))),
    ...(article.guides.length ? ['## In Docs', ...article.guides.map(link)] : []),
  ].filter(Boolean).join('\n\n') + '\n';
}
