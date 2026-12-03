'use client';

import { useConvexConnectionState } from 'convex/react';
import { useEffect, useState } from 'react';

type Phase = 'hidden' | 'reconnecting' | 'restored' | 'leaving';

/** A blip shorter than this says nothing. */
const GRACE_MS = 2_000;
/** How long "Back online" stays before it leaves. */
const RESTORED_MS = 1_800;
/** Matches the exit animation of `.connection-pill` in globals.css. */
const LEAVE_MS = 220;

/**
 * Convex queues writes while the socket is down and sends them once it is
 * back, so nothing fails; but a button that seems to do nothing needs an
 * explanation. Shown only after a first successful connection and once an
 * outage outlasts a blip; when the connection returns it confirms, briefly,
 * then leaves.
 */
export function ConnectionNotice() {
  const { hasEverConnected, isWebSocketConnected } = useConvexConnectionState();
  const isDown = hasEverConnected && !isWebSocketConnected;
  const [phase, setPhase] = useState<Phase>('hidden');

  // Down: announce after the grace period. Up: confirm, but only if the
  // outage was announced; a blip that was never shown stays unmentioned.
  useEffect(() => {
    const timer = isDown
      ? setTimeout(() => setPhase('reconnecting'), GRACE_MS)
      : setTimeout(() => {
          setPhase((current) =>
            current === 'reconnecting' ? 'restored' : current,
          );
        }, 0);
    return () => clearTimeout(timer);
  }, [isDown]);

  useEffect(() => {
    if (phase !== 'restored' && phase !== 'leaving') return;
    const timer = setTimeout(
      () => setPhase(phase === 'restored' ? 'leaving' : 'hidden'),
      phase === 'restored' ? RESTORED_MS : LEAVE_MS,
    );
    return () => clearTimeout(timer);
  }, [phase]);

  return (
    <div role="status" className="connection-notice">
      {phase === 'hidden' ? null : <ConnectionPill phase={phase} />}
    </div>
  );
}

export function ConnectionPill({ phase }: { phase: Exclude<Phase, 'hidden'> }) {
  const isUp = phase !== 'reconnecting';
  return (
    <p className="connection-pill text-sm" data-phase={phase}>
      <span
        aria-hidden
        className="connection-signal"
        data-state={isUp ? 'up' : 'down'}
      />
      {/* Keyed so the words cross-fade when the state changes. */}
      <span key={isUp ? 'up' : 'down'} className="connection-text">
        {isUp ? (
          <span className="text-ink font-medium">Back online</span>
        ) : (
          <>
            <span className="text-ink font-medium">
              Reconnecting
              <span aria-hidden className="ellipsis">
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </span>
            </span>{' '}
            Anything you change now is sent when you’re back.
          </>
        )}
      </span>
    </p>
  );
}
