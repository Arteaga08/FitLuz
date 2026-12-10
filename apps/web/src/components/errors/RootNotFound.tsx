'use client';

import { usePathname } from 'next/navigation';
import { RouteNotFound } from './RouteNotFound';

// A patient with a mistyped link goes back to their log, never to the owner's panel.
const RootNotFound = () => (
  <main id="content" className="mx-auto w-full max-w-[460px] px-4 pt-16">
    <RouteNotFound href={usePathname().startsWith('/mi-libreta') ? '/mi-libreta' : '/inicio'} />
  </main>
);

export { RootNotFound };
