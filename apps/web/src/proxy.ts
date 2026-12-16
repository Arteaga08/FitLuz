import { NextResponse, type NextRequest } from 'next/server';
import { buildContentSecurityPolicy } from '@/lib/security/contentSecurityPolicy';
import { forwardClient } from '@/lib/security/forwardClient';

// Next reads the nonce from the policy in the request and writes it on its own scripts.
const protectPage = (request: NextRequest) => {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = buildContentSecurityPolicy(nonce);

  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', policy);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
};

// The root redirect, the visitor IP for the API (the rewrite is in next.config.ts) and the policy of every page. The
// session is checked by the owner layout, next to the data.
const proxy = (request: NextRequest) => {
  const { pathname } = request.nextUrl;
  if (pathname === '/') return NextResponse.redirect(new URL('/inicio', request.url));
  if (pathname.startsWith('/api/')) return NextResponse.next({ request: { headers: forwardClient(request.headers) } });
  return protectPage(request);
};

// Inline export because Next reads this value statically and rejects it in an export list.
export const config = {
  matcher: [
    '/',
    '/api/v1/:path*',
    {
      source: '/((?!api/|_next/static|_next/image|favicon.ico|icon.svg|logo-placeholder.svg).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};

export { proxy };
