import { describe, expect, it, vi } from 'vitest';
import { LOGO_MAX_BYTES } from '../../../src/config/pdf';
import { createLogoFetcher } from '../../../src/integrations/logo/fetchLogo';

const URL_OK = 'https://res.cloudinary.com/demo/image/upload/v1/branding/logo.webp';
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]);

const setup = (response: () => Promise<Response>) => {
  const fetchImpl = vi.fn(response);
  const logger = { warn: vi.fn() };
  return { fetchImpl, logger, fetchLogo: createLogoFetcher({ fetchImpl, logger }) };
};
const reply = (body: Buffer, status = 200) => async () => new Response(new Uint8Array(body), { status });

describe('fetchLogo', () => {
  it('asks Cloudinary for a PNG without following redirects', async () => {
    const { fetchLogo, fetchImpl } = setup(reply(PNG));
    await expect(fetchLogo(URL_OK)).resolves.toEqual({ data: PNG, format: 'png' });
    const [url, options] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://res.cloudinary.com/demo/image/upload/f_png,c_limit,w_600,h_300/v1/branding/logo.webp');
    expect(options.redirect).toBe('error');
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it('accepts a JPEG', async () => {
    const { fetchLogo } = setup(reply(JPEG));
    await expect(fetchLogo(URL_OK)).resolves.toEqual({ data: JPEG, format: 'jpg' });
  });

  it.each([
    null,
    '',
    'not a url',
    'http://res.cloudinary.com/demo/image/upload/logo.png',
    'https://stub.invalid/branding/1',
    'https://res.cloudinary.com.evil.test/logo.png',
    'https://res.cloudinary.com:8443/logo.png',
    'https://user@res.cloudinary.com/logo.png',
    'https://169.254.169.254/latest/meta-data',
  ])('never requests %s', async (url) => {
    const { fetchLogo, fetchImpl } = setup(reply(PNG));
    await expect(fetchLogo(url)).resolves.toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    ['an error status', reply(PNG, 404)],
    ['bytes that are not PNG or JPEG', reply(Buffer.from('<html></html>'))],
    ['a file over the size cap', reply(Buffer.concat([PNG, Buffer.alloc(LOGO_MAX_BYTES)]))],
    ['a network failure', async () => Promise.reject(new TypeError('fetch failed'))],
  ])('returns null on %s and logs no url', async (_label, response) => {
    const { fetchLogo, logger } = setup(response);
    await expect(fetchLogo(URL_OK)).resolves.toBeNull();
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain('cloudinary');
  });
});
