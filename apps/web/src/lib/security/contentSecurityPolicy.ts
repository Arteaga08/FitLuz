// Cloudinary serves the photos and the logo; R2 takes the video uploads and plays them.
const PHOTO_HOST = 'https://res.cloudinary.com';
const VIDEO_HOST = 'https://*.r2.cloudflarestorage.com';

// The second barrier against injected code: only the scripts that carry the nonce of this very answer run.
const buildContentSecurityPolicy = (nonce: string, nodeEnv: string | undefined = process.env.NODE_ENV): string => {
  const isDevelopment = nodeEnv === 'development';
  // `next dev` needs eval for its error overlay, and the video stub signs http addresses on the API port.
  const devScript = isDevelopment ? " 'unsafe-eval'" : '';
  const devHost = isDevelopment ? ' http:' : '';

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${devScript}`,
    // React writes style attributes (label and theme colors), which a nonce cannot cover.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${PHOTO_HOST}`,
    `media-src 'self' blob: ${VIDEO_HOST}${devHost}`,
    `connect-src 'self' ${VIDEO_HOST}${devHost}`,
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(nodeEnv === 'production' ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
};

export { buildContentSecurityPolicy };
