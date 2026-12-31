import { DOCS_URL } from '@/lib/site';

export function HelpSchema({path,title,description,updated}: {path:string; title:string; description:string; updated:string}) {
  const data = {
    '@context':'https://schema.org', '@type':'TechArticle',
    '@id':DOCS_URL+'/'+path, identifier:path, headline:title,
    description, dateModified:updated,
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replace(/</g,'\\u003c')}} />;
}
