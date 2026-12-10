import { NextResponse, type NextRequest } from 'next/server';

// Only the root redirect. The session is checked by the owner layout, next to the data.
const proxy = (request: NextRequest) => NextResponse.redirect(new URL('/inicio', request.url));

// Inline export because Next reads this value statically and rejects it in an export list.
export const config = { matcher: '/' };

export { proxy };
