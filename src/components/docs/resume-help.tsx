'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';

const key = 'affitor:help-return';
export function rememberHelp(route: string, label: string) {
  // Keep only a public topic/answer and its label in this tab. Never store free text.
  try { sessionStorage.setItem(key, JSON.stringify({route, label, time: Date.now()})); } catch {}
}

export function readHelp() {
  try {
    const v = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (v && typeof v.label === 'string' && /^(?:[a-z0-9-]+)(?:\/[a-z0-9-]+)?$/.test(v.route)
      && Date.now() - v.time < 1800000) return { route:String(v.route), label:String(v.label) };
  } catch {}
  return null;
}

export function ResumeHelp() {
  const [recent,setRecent] = useState<ReturnType<typeof readHelp>>(null);
  useEffect(()=>{
    const restore = () => setRecent(readHelp());
    restore();
    window.addEventListener('pageshow',restore);
    return ()=>window.removeEventListener('pageshow',restore);
  },[]);
  const bar = useRef<HTMLElement>(null);
  // Fragment navigation can run before the return bar mounts. Leave room for the heading.
  useLayoutEffect(()=>{
    if(!recent || !bar.current || !location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if(!target || !target.closest('#docs-content')) return;
    const top = target.getBoundingClientRect().top;
    const inset = bar.current.getBoundingClientRect().bottom + 14;
    if(top < inset && top >= 0) window.scrollBy(0, Math.floor(top-inset));
  },[recent]);
  if(!recent) return null;
  return <nav ref={bar} className="hc-resume" aria-label="Return to Help">
    <a href={'/docs/help#'+recent.route}><ArrowLeft/> Back to Help</a>
    <span>{recent.label}</span>
  </nav>;
}

