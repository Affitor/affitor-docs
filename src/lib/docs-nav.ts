import meta from '../../content/docs-v2/meta.json';

export type DocItem = {
  id: string;
  url: string;
  label: string;
  title: string;
  description: string;
  keywords?: string[];
  audience: string;
  breadcrumb: string;
  kind: string;
};
type Section = { title: string; items: DocItem[] };
type Group = { title: string; sections: Section[] };
export const groups: Group[] = meta.groups;
export const guides = groups.flatMap(g => g.sections.flatMap(s => s.items));
export const guide = (url: string) => guides.find(p => p.url === url);

export function contextFor(url: string) {
  const group = groups.find(g => g.sections.some(s => s.items.some(i => i.url === url)));
  const section = group?.sections.find(s => s.items.some(i => i.url === url));
  const siblings = group?.sections.flatMap(s => s.items).filter(i => i.url !== '/docs') ?? [];
  const current = siblings.findIndex(i => i.url === url);
  return { group, section, item: guide(url), previous: siblings[current - 1], next: current < 0 ? undefined : siblings[current + 1] };
}
