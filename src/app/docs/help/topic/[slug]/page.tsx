import { HelpSchema } from '@/components/docs/help-schema';
import { helpMeta } from '@/lib/help-meta';
import { notFound } from 'next/navigation';
import { DocsShell } from '@/components/docs-shell';
import { TopicPage } from '@/components/docs/help-hub';
import { getTopic, topics, topicURL } from '@/components/docs/help-model';

type Props = {params: Promise<{slug: string}>};
export function generateStaticParams() {
  return Object.keys(topics).map(slug => ({slug}));
}
export async function generateMetadata({params}: Props) {
  const item = getTopic((await params).slug);
  if (!item) notFound();
  return helpMeta(item.name, item.description, 'topic', (await params).slug);
}
export default async function Page({params}: Props) {
  const {slug} = await params;
  const item = getTopic(slug);
  if (!item) notFound();
  return <DocsShell url={topicURL(slug)} title={item.name}><HelpSchema path={"help/topic/"+slug} title={item.name} description={item.description} updated={item.updated} /><TopicPage topicKey={slug} /></DocsShell>;
}
