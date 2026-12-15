'use client';

import { useRef, useState } from 'react';
import { X } from 'lucide-react';

type Asset = { src: string; width: number; height: number };
type Step = { key: string; alt: string; desktop: Asset; mobile: Asset };

function Shot({ step, full = false }: { step: Step; full?: boolean }) {
  const { desktop, mobile, alt } = step;
  const compact = step.key === 'balance' && !full;
  return <picture>
    <source media={compact ? 'all' : '(max-width: 620px)'} srcSet={mobile.src} width={mobile.width} height={mobile.height} />
    <img {...desktop} alt={alt} loading={full ? 'eager' : 'lazy'} decoding="async" />
  </picture>;
}

export function Viewer({ steps }: { steps: Step[] }) {
  const box = useRef<HTMLDialogElement>(null);
  const [current, select] = useState(0);
  const [expanded, expand] = useState(false);
  const count = steps.length;
  const step = steps[current];

  return <figure className="ad-media" data-image={step.key}>
    {count > 1 && <div className="ad-steps" role="group" aria-label="Example steps">
      {['Open menu', 'Confirm', 'Restore'].map((title, i) =>
        <button key={title} aria-pressed={i === current} onClick={() => select(i)}>{title}</button>)}
    </div>}
    <button className="ad-shot" aria-label={'Enlarge image. ' + step.alt} aria-haspopup="dialog"
      onClick={() => { expand(true); box.current?.showModal(); }}>
      <Shot step={step} />
    </button>
    <dialog className="ad-dialog ad-zoom" ref={box} aria-label="Enlarged image"
      onClose={() => expand(false)} onClick={() => box.current?.close()}>
      <button aria-label="Close image"><X /></button>
      {expanded && <Shot step={step} full />}
    </dialog>
  </figure>;
}
