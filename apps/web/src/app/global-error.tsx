'use client';

import { RouteError, type RouteErrorProps } from '@/components/errors/RouteError';
import { messages } from '@/lib/messages/es-MX';
import './globals.css';

// Replaces the root layout when that is what failed, so it brings its own document.
const GlobalError = ({ retry }: RouteErrorProps) => (
  <html lang="es-MX" data-theme="ultravioleta">
    <body>
      <title>{messages.errorPages.errorTitle}</title>
      <main id="content" className="mx-auto w-full max-w-[460px] px-4 pt-16">
        <RouteError retry={retry} />
      </main>
    </body>
  </html>
);

export default GlobalError;
