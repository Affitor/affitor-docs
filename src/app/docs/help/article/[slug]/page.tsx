import { HelpSchema } from '@/components/docs/help-schema';
import { helpMeta } from '@/lib/help-meta';
import { notFound } from 'next/navigation';
import { DocsShell } from '@/components/docs-shell';
import { ArticlePage } from '@/components/docs/help-hub';
import { articles, bySlug, articleURL, topics, topicURL } from '@/components/docs/help-model';

type Props = {params: Promise<{slug: string}>};
export function generateStaticParams() {
  return Object.values(articles).map(({slug}) => ({slug}));
}
export async function generateMetadata({params}: Props) {
  const item = bySlug((await params).slug);
  if (!item) notFound();
  return helpMeta(item.title, item.deck, 'article', item.slug);
}
export default async function Page({params}: Props) {
  const {slug} = await params;
  const item = bySlug(slug);
  if (!item) notFound();
  return <DocsShell url={articleURL(item.key)} title={item.title} parent={{label:topics[item.topic].name,href:topicURL(item.topic)}}><HelpSchema path={"help/article/"+slug} title={item.title} description={item.deck} updated={item.updated} /><ArticlePage articleKey={item.key} /></DocsShell>;
}
