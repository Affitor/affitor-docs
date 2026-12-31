import book from './help-book.json';

export type Topic = { updated: string; name: string; description: string; ids: string[] };
export type Destination = {title: string; href: string};
export type Section = {
  key: string; heading: string; steps: string[]; body: string; after: string;
  image: string; table: string[][] | null; actions: Destination[];
  example: Record<string, string | number | boolean | null> | null;
};
export type Article = {
  updated: string;
  key: string; slug: string; topic: string; title: string; deck: string;
  intro: string; sections: Section[]; related: string[]; guides: Destination[];
};
export const articles: Record<string,Article> = book.articles;
export const topics: Record<string,Topic> = book.topics;
export const getArticle = (key: string) => Object.hasOwn(articles,key) ? articles[key] : undefined;
export const getTopic = (key: string) => Object.hasOwn(topics,key) ? topics[key] : undefined;
export const bySlug = (slug: string) => Object.values(articles).find(article => article.slug === slug);
export const hub = '/docs/help';
export const articleURL = (key: string) => {
  const page = getArticle(key);
  return page ? hub + '/article/' + page.slug : hub + '#' + key;
};
export const topicURL = (key: string) => hub + '/topic/' + key;

