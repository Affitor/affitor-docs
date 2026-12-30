import { useState, useEffect } from 'react';
import { ArrowRight, List, PanelsTopLeft, type LucideIcon } from 'lucide-react';
import { Spot, type SpotName } from './spot';

export type Card = { icon: LucideIcon; label: string; url: string; description: string; art: SpotName };

export function HelpCards({ items, list, label }: { items: Card[]; list: boolean; label: string }) {
  return <nav className="guide-set" aria-label={label}>
    <div className={'adh-cards ' + (list ? 'plain' : 'tiles')} data-count={items.length}>
      {items.map(({ icon: Icon, ...item }) => <a key={item.url} href={item.url} className="guide-item">
        {list ? <span className="line-symbol"><Icon aria-hidden="true"/></span> :
          <div className="adh-art"><Spot name={item.art}/></div>}
        <div className="adh-label">
          <strong>{item.label}<ArrowRight aria-hidden="true"/></strong>
          <p>{item.description}</p>
        </div>
      </a>)}
    </div>
  </nav>;
}

export function useDirectoryLayout() {
  const [choice, setList] = useState<boolean | null>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const size = window.matchMedia('(max-width:650px)');
    const sync = () => setNarrow(size.matches);
    sync();
    size.addEventListener('change', sync);
    return () => size.removeEventListener('change', sync);
  }, []);
  const list = choice ?? narrow;
  return {list,setList};
}

export function DirectoryViews({list,setList}: {list:boolean; setList:(value:boolean)=>void}) {
  return (
    <div className="adh-views" role="group" aria-label="Directory layout">
      <button aria-label="Illustrated view" title="Illustrated view" type="button" aria-pressed={!list} onClick={() => setList(false)}><PanelsTopLeft /></button>
      <button aria-label="Compact list" title="Compact list" type="button" aria-pressed={list} onClick={() => setList(true)}><List /></button>
    </div>
  );
}
