import book from './help-book.json';
import search from './help-search.json';
import catalog from '../../generated/help-guides.json';
const norm=str=>str.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()
 .replace(/\bnext js\b/g,'nextjs').replace(/\bnode js\b/g,'node').replace(/\bwithdrawals?\b/g,'withdrawal')
 .replace(/\bsignin\b/g,'sign in').replace(/\blogin\b/g,'log in').replace(/\bcannot\b/g,'cant')
 .replace(/\b(payout|withdrawal|application|commission|click|signup|reward|order|invoice|link|payment|program|sale|affiliate|error)s\b/g,'$1')
 .replace(/\s+/g,' ');
const words=s=>[...new Set(norm(s).split(' ').filter(x=>x&&!/^(a|and|an|of|the|my|your|in|is|i|im|am|its|why|did|do|to|for|what|can|me|this|it|how|does|have|has|on|from|with|there|where|but|get|we|you|still|see|just|received|receive|have|not|yet|was|has|please|from|didnt|doesnt)$/.test(x)))];
const entries=[
  ...Object.entries(search.alias).map(([key,alias])=>({key,title:book.articles[key].title,alias})),
  ...Object.entries(search.support).map(([key,item])=>({key,...item})),
];
const questions=entries.map(({key,title,alias:aliases,href})=>{
  return {key, title, href, terms:[title,...aliases].map(t=>({p:norm(t),w:words(t)}))};
});
const tech=/\b(api|http|cli|transaction|stripe|revoke|disconnect|sdk|webhook|server|nextjs|node|polar|integration|install|doctor|express|fastify|terminal|tracker|cookie|cors|checkout|endpoint|oauth|mcp|agent|script|provisional|key|payload|token|json|error|200|400|403|401|404|409|422|429|500|503|attributed|response|install|javascript|python|curl|refund id|click id)\b/;
export function rank(original) {
  const phrase=norm(original), tokens=words(phrase);
  if (['pending','pending status','still pending','what does pending mean','why is it pending'].includes(phrase))
    return {group:'pending',hits:['apply','approval','commission-status','transfer'].map(key=>questions.find(q=>q.key===key)),guides:[]};
  if (['missing referral','pending referral','referral pending'].includes(phrase))
    return {group:'missing referral',hits:['commission','reward'].map(key=>questions.find(q=>q.key===key)),guides:[]};
  if (/^(my )?(payment failed|failed payment|payment failure|payment didnt go through)$/.test(phrase))
    return {group:'payment failed',hits:['changed','invoice','sale'].map(key=>questions.find(q=>q.key===key)),guides:[]};
  const direct=(...keys)=>({hits:keys.map(key=>questions.find(q=>q.key===key)).filter(Boolean),guides:[]});
  if (/\b(pending|approve|approval)\b/.test(phrase)) {
    if (/application|joining|apply/.test(phrase)) return direct('apply');
    if (/withdraw|transfer/.test(phrase)) return direct('transfer');
    if (/balance/.test(phrase)) return direct('commission-status');
    if (/payout/.test(phrase)) return direct('transfer','commission-status');
    if (/commission|automatic|hold/.test(phrase)) return direct('approval','commission-status');
  }
  if (/who gets credit|first click|last click/.test(phrase)) return phrase.includes('brand') ? direct('refer','reward') : direct('credit');
  if (/click/.test(phrase) && /lead|sign ?up/.test(phrase))return direct('signup','click');
  if (/click/.test(phrase) && /no earning|no sale|no commission/.test(phrase))return direct('commission');
  if (/attribution window expired|commission id null|http 200/.test(phrase))return direct('http');
  if (/api key/.test(phrase) && /provider|gateway|payment|checkout/.test(phrase))return direct('gateway');
  if (/^(where (can i|do i) (get|find) (my |a |an )?)?(affitor |program )?api keys?$/.test(phrase))
    return {hits:[],guides:[{name:'Manage program API keys',label:'Manage program API keys',href:'/docs/brand/api-keys'}]};
  if (/\b(choose|pick|find)\b.*program/.test(phrase) && !/my program|cant|missing/.test(phrase)) return direct('choose');
  if (/^(new program|(?:start|create|set up|launch) (?:a |my )?(?:new |first )?(?:affiliate )?program)$/.test(phrase))
    return {hits:[],guides:[{name:'Launch your first affiliate program',label:'Launch your first affiliate program',href:'/docs/brand/quickstart'}]};
  if(!tokens.length) return {hits:[],guides:[]};
  const prefix=t=>t.length>=4&&t!=='sign', n=tokens.length, technical=tech.test(phrase)||original.includes('_');
  const match=(w)=>tokens.reduce((count,t)=>count+Number(w.some(s=>s===t||prefix(t)&&s.startsWith(t))),0);
  function score(w,p){
    if (phrase===p) return 150;
    const m=match(w);
    if(!m||m/n<.59||n>1&&m===1)return 0;
    return 55*m/n+25*m/w.length+(p.includes(phrase)?8:0)+(m===n?20:0);
  }
  const sorted=(a,b)=>b.rating-a.rating;
  const hits=questions.filter(q=>technical || q.terms.some(t=>t.p===phrase) || !["http","duplicate","signup"].includes(q.key)||tokens.includes("lead") || tokens.includes("leads") || tokens.includes("signup") || tokens.includes("duplicate")).map(q=>({...q,rating:Math.max(...q.terms.map(t=>score(t.w,t.p)))})).filter(q=>q.rating>0).sort(sorted);
  const best=hits[0]?.rating||0;
  const guides=[];
  const exact=catalog.guides.find(([name])=>norm(name)===phrase);
  if(exact) return {hits:hits.filter(q=>q.rating===150).slice(0,3),guides:[{name:exact[0],href:exact[1],label:exact[0],desc:exact[2]}]};
  if(/(revoke|disconnect|change).*(mcp|ai app|access)|(mcp|ai app).*(revoke|disconnect)/.test(phrase)) return {hits:[],guides:[{name:'MCP server and permissions',label:'Change or revoke access',href:'/docs/ai/mcp#change-or-revoke-access'}]};
  const code=catalog.errorIds.find(c=>original.toLowerCase().split(/[^a-z0-9_]/).includes(c)&&c!=='duplicate_transaction');
  if(code) return {hits:[],guides:[{name:'API errors',label:code,href:'/docs/api/errors#'+code,desc:'Check the meaning of the code and the next step.'}]};
  if(/\b(400|401|403|404|409|410|422|429|500|503)\b/.test(phrase))return {hits:[],guides:[{name:'API errors',label:'Check the HTTP status',href:'/docs/api/errors#choose-the-next-action',desc:'Match the response to the next step.'}]};
  if(tokens.includes('password')&&tokens.some(t=>['forgot','reset','forgotten'].includes(t)))return {hits:questions.filter(q=>q.key==='password'),guides:[]};
  if(!technical&&['sign in','log in','sign in help','log in help','cant sign in','cant log in','trouble signing in'].includes(phrase))return {hits:questions.filter(q=>['code','password'].includes(q.key)),guides:[]};
  if(tokens.includes('code')&&tokens.some(t=>['email','verification','resend','expired','sign','log','never','got','arrived'].includes(t))&&!technical)return {hits:questions.filter(q=>q.key==='code'),guides:[]};
  for(const [name,href,desc,keywords,heads,isTech] of catalog.guides) {
    if(isTech&&!technical)continue;
    if(technical && tokens.includes('api') && tokens.includes('error') && !isTech)continue;
    let rating=score(words(name),norm(name)), dest=href, label=name;
    if(href.endsWith('/tracking/clicks') && tokens.includes('script')&&tokens.includes('install')) rating=160;
    for(const [s,h] of heads) {
      const value=score(words(s),norm(s));
      if(value>rating){rating=value;dest=h;label=s}
    }
    if(!rating&&n>1&&match(words([name,desc,...keywords].join(' ')))===n) rating=22;
    if(rating)guides.push({name,label,href:dest,desc,rating});
  }
  return {hits:hits.filter(q=>q.rating>=best*.7).slice(0,4),guides:guides.sort(sorted).slice(0,5)};
}

export const groupQueries = {
  pending:'Where do you see “Pending”?', 'payment failed':'Which payment failed?', 'missing referral':'What did you share?'
};
