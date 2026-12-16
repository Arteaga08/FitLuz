import { NextResponse, type NextRequest } from 'next/server';
import { forwardClient } from '@/lib/security/forwardClient';

// The root redirect, and the visitor IP for the API (the rewrite is in next.config.ts). The session is checked by the
// owner layout, next to the data.
const proxy = (request: NextRequest) => {
  if (request.nextUrl.pathname === '/') return NextResponse.redirect(new URL('/inicio', request.url));
  return NextResponse.next({ request: { headers: forwardClient(request.headers) } });
};

// Inline export because Next reads this value statically and rejects it in an export list.
// The fake video bucket of local development is left out: the proxy would cut a body over 10 MB.
export const config = { matcher: ['/', '/api/v1/((?!dev/video-bucket).*)'] };

export { proxy };
