'use client';

import { Check, Link2, Share } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from './ui/primitives';

/** Phones get the share sheet; elsewhere it copies the link. Client only. */
export function ShareButton({
  title,
  path,
  className,
}: {
  title: string;
  path: string;
  className?: string;
}) {
  const [canShare] = useState(
    () =>
      typeof navigator.share === 'function' &&
      window.matchMedia('(pointer: coarse)').matches,
  );
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const share = async () => {
    const url = new URL(path, window.location.origin).toString();
    if (canShare) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setIsCopied(true);
    } catch {
      window.prompt('Copy this link', url);
    }
  };

  const Icon = isCopied ? Check : canShare ? Share : Link2;
  return (
    <>
      <Button variant="quiet" onClick={share} className={className}>
        <Icon className="size-4" aria-hidden />
        {isCopied ? 'Link copied' : canShare ? 'Share' : 'Copy link'}
      </Button>
      <span role="status" className="visually-hidden">
        {isCopied ? 'Link copied' : ''}
      </span>
    </>
  );
}
