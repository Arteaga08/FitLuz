import type { Metadata, Viewport } from 'next';
import { DM_Sans, Sora } from 'next/font/google';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { messages } from '@/lib/messages/es-MX';
import './globals.css';

const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' });
const sora = Sora({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-sora' });

const metadata: Metadata = {
  title: { default: messages.app.name, template: `%s · ${messages.app.name}` },
  description: messages.app.description,
  robots: { index: false, follow: false },
};

const viewport: Viewport = { colorScheme: 'dark' };

// Every page is rendered per request: the nonce of its policy cannot be written into a page built in advance.
const RootLayout = async ({ children }: { children: ReactNode }) => {
  await connection();

  return (
    <html lang="es-MX" data-theme="ultravioleta" className={`${dmSans.variable} ${sora.variable}`}>
      {/* Browser extensions add attributes to <body> before React loads; that is not a mismatch of ours. */}
      <body suppressHydrationWarning>
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-raised focus:px-4 focus:py-3 focus:font-semibold"
        >
          {messages.app.skipToContent}
        </a>
        {children}
      </body>
    </html>
  );
};

export { metadata, viewport };
export default RootLayout;
