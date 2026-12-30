'use client';

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowUp, ArrowUpRight, BookOpen, ChevronRight, FileText, KeyRound, Link2, CirclePercent, MousePointerClick, Receipt, Search, Store, UsersRound, Wallet, X,
} from 'lucide-react';
import { DirectoryViews, useDirectoryLayout, HelpCards, type Card } from './help-cards';
import './home.css';
import meta from '../../../content/docs/meta.json';
import { articles, topics, articleURL, getArticle, getTopic, hub, topicURL, type Section } from './help-model';
import { rank, groupQueries } from './help-search';
import { rememberHelp } from './resume-help';
import { PageTools } from './reading';
import { StepMedia } from './step-media';
import './help-hub.css';

const cards: Card[] = ([
  ['applications',Store,'marketplace'], ['links',Link2,'referral-links'],
  ['earnings',CirclePercent,'commission-rules'], ['payouts',Wallet,'withdrawals'],
  ['programs',UsersRound,'programs'], ['billing',Receipt,'partner-payouts'],
  ['tracking',MousePointerClick,'tracking'], ['access',KeyRound,'start-guide'],
] as const).map(([key,icon,art]) => ({
  icon, art, label:topics[key].name, description:topics[key].description, url:topicURL(key),
}));
const featured = ['commission','apply','signup','withdraw','click','gateway'];
const labels: Record<string,string> = {
  apply:'On my application', approval:'On a commission', 'commission-status':'On my balance',
  transfer:'On a withdrawal', commission:'I shared a product link', reward:'I introduced a brand to Affitor',
  changed:'My withdrawal', invoice:'A brand invoice', sale:'A customer payment',
};

const day = (value:string) => new Date(value+'T00:00:00Z').toLocaleDateString('en-US',{dateStyle:'long',timeZone:'UTC'});
function text(value:string) {
  return value.split('**').map((s,i) => i % 2 ? <strong key={i}>{s}</strong> : <Fragment key={i}>{s}</Fragment>);
}
function Row({id,compact,grouped}: {id:string; compact?:boolean; grouped?:boolean}) {
  const a=getArticle(id);
  if (!a) return null;
  return <a className="hb-row" href={articleURL(id)}>
    <span><strong>{grouped ? labels[id] || a.title : a.title}</strong>
    {!compact && <span>{grouped ? a.title : a.deck}</span>}</span>
    <ChevronRight aria-hidden="true"/>
  </a>;
}
function Links({ids,compact=false}: {ids:string[];compact?:boolean}) {
  return <div className="hb-rows">{ids.map(id=><Row key={id} id={id} compact={compact}/>)}</div>;
}

type SearchResult = {
  hits:{key:string;title:string;href?:string}[];
  guides:{name:string;label:string;href:string}[];
  group?:keyof typeof groupQueries;
};
// Shell links (All guides, role links, breadcrumbs and search) sit outside the article.
function useHelpReturn(key:string, title:string, sections?:Section[]) {
  useEffect(()=>{
    function save(event:MouseEvent) {
      const link=event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement) || link.origin!==location.origin) return;
      if (!/^\/docs(?:\/|$)/.test(link.pathname) || /^\/docs\/help(?:\/|$)/.test(link.pathname) || link.pathname.endsWith('.md')) return;
      const hash=location.hash.slice(1);
      const anchor=hash && sections?.some(section=>section.key===hash) ? '/'+hash : '';
      rememberHelp(key+anchor,title);
    }
    document.addEventListener('click',save,true);
    document.addEventListener('auxclick',save,true);
    return ()=>{
      document.removeEventListener('click',save,true);
      document.removeEventListener('auxclick',save,true);
    };
  },[key,title,sections]);
}

function Explorer({children}: {children: ReactNode}) {
  const field = useRef<HTMLInputElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const [query, input] = useState('');
  const term = query.trim();
  const result = useMemo(()=>rank(term) as SearchResult,[term]);
  const group = result.group && groupQueries[result.group];
  const found=result.hits.length+result.guides.length;
  useEffect(()=>{
    const load=()=>{
      const url = new URL(window.location.href);
      input((url.searchParams.get('q') || history.state?.affitorHelpSearch || '').slice(0,120));
      if (['#find-help','#search-for-the-exact-message'].includes(url.hash)) field.current?.focus();
    };
    function keys(e:KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.altKey || e.ctrlKey || document.querySelector('dialog[open]')) return;
      if ((e.target as HTMLElement)?.closest('input, textarea, [contenteditable]')) return;
      e.preventDefault(); e.stopPropagation();
      field.current?.focus();
      field.current?.scrollIntoView({block:'center'});
    }
    load();
    window.addEventListener('pageshow',load); window.addEventListener('hashchange',load);
    window.addEventListener('keydown',keys,true);
    return ()=>{ window.removeEventListener('pageshow',load); window.removeEventListener('hashchange',load); window.removeEventListener('keydown',keys,true); };
  },[]);
  function change(value:string) {
    input(value);
    // Keep the search in the current history entry. Do not send the typed query to the server.
    const url=new URL(location.href);
    url.searchParams.delete('q');
    history.replaceState({...history.state,affitorHelpSearch:value},'',url.pathname+url.search+url.hash);
  }
  function clear() { change(''); field.current?.focus(); }
  function targets() { return Array.from(view.current?.querySelectorAll<HTMLAnchorElement>('a') || []); }
  return <>
    <div className="hb-find" id="find-help">
      <h1>How can we help?</h1>
      <form role="search" className="hb-search" aria-label="Search Help" onSubmit={e=>{
        e.preventDefault();
        if (term && found===1) targets()[0]?.click();
        else if (term) targets()[0]?.focus();
      }} onKeyDown={e=>{
        if(e.key==='Escape') clear();
        if(e.key==='ArrowDown' && term){e.preventDefault();targets()[0]?.focus();}
      }}>
        <label htmlFor="help-search"><Search aria-hidden="true"/><span className="hc-only">Search Help</span></label>
        <input id="help-search" ref={field} value={query} maxLength={120} autoComplete="off" type="text"
          onChange={e=>change(e.target.value)} placeholder="Search for articles…" aria-keyshortcuts="/"/>
        {query && <button type="button" onClick={clear} aria-label="Clear search"><X/></button>}
        <button type="submit" className="hb-submit" disabled={!term || !found} aria-label="Search articles"><ArrowUp/></button>
      </form>
    </div>
    <div hidden={!!term}>{children}</div>
    {term && <div className="hb-results" ref={view} onKeyDown={e=>{
      if (e.key==='Escape'){e.preventDefault();clear();return;}
      if(!['ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      const items=targets(), next=items.indexOf(document.activeElement as HTMLAnchorElement)+(e.key==='ArrowUp'?-1:1);
      if(next<0)field.current?.focus(); else items[next]?.focus();
    }}>
      <span className="hc-only" role="status">{found} results</span>
      {result.hits.length>0 && <><h2>{group || 'Help articles'}</h2>
        <div className="hb-rows">{result.hits.map(hit=>getArticle(hit.key)
          ? <Row key={hit.key} id={hit.key} grouped={!!group}/>
          : <a key={hit.key} className="hb-row" href={hit.href}><strong>{hit.title}</strong><ChevronRight/></a>)}</div></>}
      {result.guides.length>0 && <><h2>In Docs</h2><div className="hb-rows">{result.guides.map(g=>
        <a key={g.href} href={g.href} className="hb-row"><span><strong>{g.label}</strong>{g.name!==g.label&&<span>{g.name}</span>}</span><BookOpen/></a>
      )}</div></>}
      {!found && <><h2>No matching articles</h2><p>Try a shorter phrase, like “pending” or “missing clicks”.</p>
        <button className="hb-link" onClick={clear}>Clear search</button><Directory/></>}
    </div>}
  </>;
}
function Directory(){
  const {list,setList} = useDirectoryLayout();
  return <>
    <div className="adh-filter">
      <h2>Browse by topic</h2>
      <DirectoryViews list={list} setList={setList}/>
    </div>
    <HelpCards items={cards} list={list} label="Help topics"/>
  </>;
}
export function HelpHome(){
  useHelpReturn('home','Help');
  useEffect(()=>{
    function canonical(){
      const raw=location.hash.slice(1);
      // The section that moved to the contact page.
      if (raw==='decide-whom-to-contact') { location.replace(hub+'/contact#choose-a-contact'); return; }
      const [key,part]=raw.split('/');
      const article=getArticle(key);
      if(article) {
        const anchor=part && article.sections.some(s=>s.key===part) ? '#'+part : '';
        location.replace(articleURL(key)+anchor);
      } else if (key==='topic' && getTopic(part)) location.replace(topicURL(part));
      else if (getTopic(key)) location.replace(topicURL(key));
    }
    canonical();
    window.addEventListener('hashchange',canonical);
    return ()=>window.removeEventListener('hashchange',canonical);
  },[]);
  return <article data-page-id="48" className="ad-home"><div className="adh-main directory-page hb-home">
    <Explorer>
      <Directory/>
      <section className="hb-common"><h2>Common questions</h2><Links ids={featured} compact/></section>

    </Explorer>
  </div></article>;
}
const groups:Record<string, {title:string;ids:string[]}[]>={
  tracking:[
    {title:'Find a missing event',ids:['click','signup','sale']},
    {title:'Connect and test a checkout',ids:['gateway','connect','test']},
    {title:'Understand a sale response',ids:['http','duplicate']},
  ],
  earnings:[
    {title:'Track a commission',ids:['commission','credit','commission-status','refund']},
    {title:'Review commissions for your program',ids:['approval']},
    {title:'Refer a brand to Affitor',ids:['reward']},
  ],
};
export function TopicPage({topicKey}: {topicKey:string}){
  const topic=topics[topicKey];
  useHelpReturn('topic/'+topicKey,topic.name);
  return <article data-page-id={"help/topic/"+topicKey} className="hb-frame hb-list">
      <div className="hb-heading">
        <div><h1>{topic.name}</h1><p className="hb-lede">{topic.description}</p></div>
      </div>
      {groups[topicKey]?.map(g=><section key={g.title} className="hb-group"><h2>{g.title}</h2>
        <Links ids={g.ids}/></section>) || <Links ids={topic.ids}/>}
  </article>;
}

function Steps({section:s}: {section:Section}){
  const image = s.image && Object.hasOwn(meta.media,s.image) ? s.image as keyof typeof meta.media : null;
  return <section className="hb-section" aria-labelledby={s.key}>
    <h2 id={s.key}><a href={'#'+s.key}>{s.heading}</a></h2>
    {s.body && <p>{text(s.body)}</p>}
    {s.steps.length>0 && <ol>{s.steps.map((step,i)=><li key={i}>{text(step)}</li>)}</ol>}
    {s.table && <div className="hb-table compare-frame" role="region" aria-label={s.heading} tabIndex={0}>
      <table><thead><tr>{s.table[0].map(cell=><th key={cell} scope="col">{cell}</th>)}</tr></thead>
        <tbody>{s.table.slice(1).map(row=><tr key={row[0]}>
          <th scope="row">{text(row[0])}</th>{row.slice(1).map((cell,i)=><td key={i}>{text(cell)}</td>)}
        </tr>)}</tbody>
      </table>
    </div>}
    {s.example && <pre><code>{'{\n'}{Object.entries(s.example).map(([key,value],i,all)=>
      <Fragment key={key}>  <span>{JSON.stringify(key)}</span>{': '}<b>{JSON.stringify(value)}</b>{i<all.length-1?',':''}{'\n'}</Fragment>
    )}{'}'}</code></pre>}
    {s.after && <p>{text(s.after)}</p>}
    {s.actions.length>0 && <div className="hb-actions">{s.actions.map(link=>
      <a href={link.href} key={link.href} target="_blank" rel="noopener noreferrer">{link.title}<ArrowUpRight aria-hidden="true"/><span className="hc-only"> opens in Affitor in a new tab</span></a>
    )}</div>}
    {image && <div className="hb-figure">
      <StepMedia name={image} alt={meta.media[image].alt}/>
      {image.startsWith('help-') && <p className="hb-caption">{meta.media[image].alt}</p>}
    </div>}
  </section>;
}
export function ArticlePage({articleKey}: {articleKey:string}){
  const a=articles[articleKey];
  useHelpReturn(a.key,a.title,a.sections);
  const [current,mark]=useState(a.sections[0].key);
  useEffect(()=>{
    const headings=a.sections.map(s=>document.getElementById(s.key));
    const update=()=>{
      const top=(document.querySelector('.ad-top')?.getBoundingClientRect().bottom ?? 0)+36;
      let key=a.sections[0].key;
      headings.forEach(h=>{if(h && h.getBoundingClientRect().top<=top)key=h.id;});
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) {
        const target=headings.find(h=>h && '#'+h.id===location.hash);
        const rect=target?.getBoundingClientRect();
        if(target && rect && rect.top>=top-64 && rect.top<innerHeight) key=target.id;
        else if (scrollY>0) key=a.sections[a.sections.length-1].key;
      }
      mark(key);
    };
    const observer=new ResizeObserver(update);
    observer.observe(document.body);
    update(); window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('hashchange',update);
    window.addEventListener('resize',update);
    return ()=>{observer.disconnect(); window.removeEventListener('scroll',update);
      window.removeEventListener('hashchange',update); window.removeEventListener('resize',update);};
  },[a]);
  const contents=a.sections.length>1 && <nav aria-label="Article sections">{a.sections.map(s=>
    <a key={s.key} href={'#'+s.key} aria-current={s.key===current?'location':undefined}>{s.heading}</a>)}</nav>;
  return <div className="hb-frame"><div className="hb hb-read">
    <article data-page-id={"help/article/"+a.slug}>
      <h1>{a.title}</h1>
      <p className="hb-lede">{text(a.intro)}</p>
      <p className="hb-date">Updated <time dateTime={a.updated}>{day(a.updated)}</time></p>
      {contents && <details className="hb-mobile"><summary>In this article<ChevronRight/></summary>{contents}</details>}
      {a.sections.map(s=><Steps key={s.key} section={s}/>)}
      <section className="hb-related">
        <h2>Related articles</h2>
        <Links ids={a.related} compact/>
        {a.guides.length>0 && <><h3>In Docs</h3>
          {a.guides.map(g=><a key={g.href} className="hb-guide" href={g.href}><FileText aria-hidden="true"/>{g.title}</a>)}</>}
      </section>
    </article>
    <aside className="hb-side">
      {contents && <><h3>In this article</h3>{contents}</>}
      <PageTools href={articleURL(a.key)+'.md'}/>
    </aside>
  </div>
  </div>;
}
