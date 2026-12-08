import type { Logger } from '../../config/logger';
import { LOGO_FETCH_TIMEOUT_MS, LOGO_HOST, LOGO_MAX_BYTES } from '../../config/pdf';
import { detectImageType } from '../../utils/detectImageType';

type Logo = { data: Buffer; format: 'png' | 'jpg' };
type LogoFetcherDeps = { logger: Pick<Logger, 'warn'>; fetchImpl?: typeof fetch };

// The url comes from our own database, but the server still only talks to the image host (no SSRF).
// react-pdf cannot read WebP, so Cloudinary is asked to deliver PNG, no larger than the header needs.
const toAllowedUrl = (raw: string): string | null => {
  if (!URL.canParse(raw)) return null;
  const url = new URL(raw);
  const allowed = url.protocol === 'https:' && url.host === LOGO_HOST && !url.username && !url.password;
  if (!allowed) return null;
  url.pathname = url.pathname.replace('/upload/', '/upload/f_png,c_limit,w_600,h_300/');
  return url.toString();
};

// Reads the body in chunks and gives up as soon as it passes the cap.
const readCapped = async (response: Response): Promise<Buffer | null> => {
  if (!response.body) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > LOGO_MAX_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

const download = async (url: string, fetchImpl: typeof fetch): Promise<Logo | null> => {
  const response = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(LOGO_FETCH_TIMEOUT_MS) });
  if (!response.ok) return null;
  const data = await readCapped(response);
  const type = data ? detectImageType(data) : null;
  if (!data || (type !== 'png' && type !== 'jpeg')) return null;
  return { data, format: type === 'png' ? 'png' : 'jpg' };
};

// A PDF without a logo is better than no PDF: every failure ends in null.
const createLogoFetcher = ({ logger, fetchImpl = fetch }: LogoFetcherDeps) => {
  return async (raw: string | null): Promise<Logo | null> => {
    const url = raw ? toAllowedUrl(raw) : null;
    if (!url) return null;
    try {
      const logo = await download(url, fetchImpl);
      if (!logo) logger.warn({ reason: 'unusable' }, 'pdf logo skipped');
      return logo;
    } catch (error) {
      logger.warn({ errorName: error instanceof Error ? error.name : 'unknown' }, 'pdf logo skipped');
      return null;
    }
  };
};

type LogoFetcher = ReturnType<typeof createLogoFetcher>;

export { createLogoFetcher };
export type { Logo, LogoFetcher };
