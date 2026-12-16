'use client';

import { useEffect, useState } from 'react';
import { Check, Link2 } from 'lucide-react';

export function CopyLink({ url }: { url: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  useEffect(() => {
    if (status !== 'copied') return;
    const timeout = window.setTimeout(() => setStatus('idle'), 2000);
    return () => window.clearTimeout(timeout);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  }

  return (
    <div className="cl-share">
      <button type="button" className="cl-copy" onClick={copy} aria-live="polite">
        {status === 'copied' ? <><Check />Copied</> : <><Link2 />Copy link</>}
      </button>
      {status === 'manual' && (
        <input
          aria-label="Link to copy"
          readOnly
          autoFocus
          value={url}
          onFocus={event => event.target.select()}
          onBlur={() => setStatus('idle')}
          onKeyDown={event => {
            if (event.key === 'Escape') event.currentTarget.parentElement?.querySelector('button')?.focus();
          }}
        />
      )}
    </div>
  );
}
