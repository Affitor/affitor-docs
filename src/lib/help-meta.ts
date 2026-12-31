import type { Metadata } from 'next';
import { SITE_URL } from './site';

export function helpMeta(title:string,description:string,kind:'home'|'topic'|'article',slug=''): Metadata {
  const url=SITE_URL+'/docs/help'+(kind==='home'?'':'/'+kind+'/'+slug);
  const image={url:SITE_URL+'/docs/help/share/'+(slug || 'home')+'.png',width:1200,height:630,alt:title+' · Affitor Help'};
  return {
    title:{absolute:title+' · Affitor Help'},description,
    ...(process.env.VERCEL_ENV==='preview' && {robots:{index:false,follow:false}}),
    alternates:{canonical:url,types:{'text/markdown':url+'.md'}},
    openGraph:{title,description,url,type:kind==='article'?'article':'website',siteName:'Affitor Help',images:[image]},
    twitter:{card:'summary_large_image',title,description,images:[image]},
  };
}
