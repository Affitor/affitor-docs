'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import './viewer.css';

export function ZoomImage({ children, alt }: { children: ReactNode; alt: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shot, setShot] = useState<{ src: string; host: Element } | null>(null);
  const [large, setLarge] = useState(false);

  useEffect(() => {
    if (shot) dialog.current?.showModal();
  }, [shot]);

  return (
    <>
      <button
        className="cl-zoom"
        type="button"
        aria-label={`Enlarge image. ${alt}`}
        aria-haspopup="dialog"
        onClick={({ currentTarget }) => {
          const image = [...currentTarget.querySelectorAll('img')].find((img) => img.getClientRects().length);
          if (!image) return;
          setLarge(false);
          setShot({ src: image.currentSrc || image.src, host: currentTarget.closest('.cl') ?? document.body });
        }}
      >
        {children}
      </button>
      {/* A Markdown image can live inside a paragraph. Mount its dialog outside the prose. */}
      {shot && createPortal(
        <dialog
          ref={dialog}
          className="cl-viewer"
          aria-label="Enlarged image"
          onClose={() => setShot(null)}
          onClick={(event) => {
            if (event.target === event.currentTarget) dialog.current?.close();
          }}
        >
          <button type="button" className="cl-close" aria-label="Close image" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
          <button
            type="button"
            className="cl-full"
            aria-label={large ? 'Fit image to screen' : 'Zoom in'}
            aria-expanded={large}
            onClick={() => setLarge(!large)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- reuse the exact theme and phone source */}
            <img src={shot.src} alt={alt} />
          </button>
        </dialog>,
        shot.host,
      )}
    </>
  );
}

export function Demo({ src, alt, theme }: { src: string; alt: string; theme: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current!;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const sync = () => {
      if (!visible || document.hidden || motion.matches) video.pause();
      else void video.play().catch(() => { /* Native controls remain available. */ });
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio > 0;
      sync();
    }, { threshold: 0.01 });
    observer.observe(video);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return (
    <video
      ref={ref}
      className={`cl-${theme}`}
      muted loop playsInline controls preload="none"
      poster={src.replace(/\.mp4$/, '.poster.png')}
      aria-label={alt}
    >
      <source src={src} type="video/mp4" />
    </video>
  );
}
