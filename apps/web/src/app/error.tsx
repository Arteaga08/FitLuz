'use client';

import { RouteError, type RouteErrorProps } from '@/components/errors/RouteError';

const RootError = ({ retry }: RouteErrorProps) => (
  <main id="content" className="mx-auto w-full max-w-[460px] px-4 pt-16">
    <RouteError retry={retry} />
  </main>
);

export default RootError;
