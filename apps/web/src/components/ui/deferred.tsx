'use client';

import { useEffect, useState, type ComponentType } from 'react';
import { messages } from '@/lib/messages/es-MX';
import { Button } from './Button';
import { InlineError } from './InlineError';

// Long enough after `load` for the screen's own requests to finish on a slow phone: downloading earlier would slow them.
const IDLE_DELAY_MS = 2000;

// A piece of a dialog that is downloaded apart from the screen. Unlike React.lazy, once it is here it paints in the
// same render, so an opening box never blinks through its placeholder.
const deferred = <P extends object>(load: () => Promise<ComponentType<P>>, Fallback: ComponentType) => {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<void> | null = null;

  const preload = () => {
    pending ??= load().then(
      (component) => {
        loaded = component;
      },
      (error: unknown) => {
        pending = null;
        throw error;
      },
    );
    return pending;
  };

  const Component = (props: P) => {
    const [, setArrived] = useState(false);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
      if (loaded || failed) return;
      let mounted = true;
      preload().then(
        () => mounted && setArrived(true),
        () => mounted && setFailed(true),
      );
      return () => {
        mounted = false;
      };
    }, [failed]);

    const Loaded = loaded;
    if (Loaded) return <Loaded {...props} />;
    if (!failed) return <Fallback />;
    return (
      <div className="flex flex-col items-start gap-3">
        <InlineError>{messages.common.openError}</InlineError>
        <Button variant="secondary" onClick={() => setFailed(false)}>
          {messages.common.retry}
        </Button>
      </div>
    );
  };

  return { Component, preload };
};

// Downloads the pieces once the screen is done, so the first tap rarely has to wait. Returns how to call it off.
const preloadWhenIdle = (...preloads: (() => Promise<unknown>)[]) => {
  let timer: number | undefined;
  let idle: number | undefined;

  // A failure here says nothing: opening the dialog asks again and reports it there.
  const run = () => preloads.forEach((preload) => void preload().catch(() => {}));
  const schedule = () => {
    timer = window.setTimeout(() => {
      // Safari has no requestIdleCallback.
      if ('requestIdleCallback' in window) idle = window.requestIdleCallback(run);
      else run();
    }, IDLE_DELAY_MS);
  };

  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });

  return () => {
    window.removeEventListener('load', schedule);
    window.clearTimeout(timer);
    if (idle !== undefined) window.cancelIdleCallback(idle);
  };
};

export { deferred, preloadWhenIdle };
