import { topics, articleURL, topicURL, getArticle } from '@/components/docs/help-model';
import { rank } from '@/components/docs/help-search';
import { source } from '@/lib/source';
import { guide, guides } from '@/lib/docs-nav';
import { createFromSource } from 'fumadocs-core/search/server';

const search = createFromSource(source, {
  buildIndex(page) {
    const item = guide(page.url);
    const content = [item?.label, page.data.description, ...(item?.keywords ?? [])].join(' ');
    return {
      id: page.url,
      title: page.data.title,
      url: page.url,
      structuredData: {
        headings: page.data.structuredData?.headings ?? [],
        contents: [{ content, heading: undefined }, ...(page.data.structuredData?.contents ?? [])],
      },
    };
  },
});

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get('query')?.trim().toLowerCase();
  const response = await search.GET(request);
  if (!response.ok || !query) return response;
  const exact = guides.filter(item =>
    [item.title, item.label, ...(item.keywords ?? [])].some(term => term.toLowerCase() === query)
  );
  const hits: ({ key:string } | undefined)[] = rank(query).hits;
  const help = [
    ...Object.entries(topics).filter(([, topic]) => topic.name.toLowerCase().includes(query))
      .map(([key, topic]) => ({url:topicURL(key), content:topic.name, section:'Help'})),
    ...hits.flatMap(hit => {
      if (!hit) return [];
      const { key } = hit;
      const article = getArticle(key);
      return article ? [{url:articleURL(key), content:article.title, section:'Help / '+topics[article.topic].name}] : [];
    }),
  ];
  if (!exact.length && !help.length) return response;
  const matches = await response.json();
  return Response.json([
    ...exact.map(item => ({ id: item.url, url: item.url, type: 'page', content: item.title })),
    ...help.map(item => ({...item, id:item.url, type:'page'})),
    ...matches.filter((match: { url: string }) => !exact.some(item => item.url === match.url)),
  ]);
}
