import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { checkLogoFile, toLogoError } from './logoFile';

const text = messages.settings.logo;
const MB = 1024 * 1024;

describe('checkLogoFile', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts a %s of up to 2 MB', (type) => {
    expect(checkLogoFile({ type, size: 2 * MB })).toBeNull();
    expect(checkLogoFile({ type, size: 2 * MB + 1 })).toBe(text.wrongType);
  });

  it.each(['image/gif', 'image/svg+xml', 'application/pdf', ''])('rejects %j', (type) => {
    expect(checkLogoFile({ type, size: 10 })).toBe(text.wrongType);
  });
});

describe('toLogoError', () => {
  it.each([
    [413, text.wrongType],
    [429, text.tooMany],
    [502, text.failed],
    [400, 'Ese archivo no es una imagen.'],
  ])('explains a %i', (status, expected) => {
    expect(toLogoError(new ApiError('Ese archivo no es una imagen.', status), text.failed)).toBe(expected);
  });

  it('uses the fallback for anything else', () => {
    expect(toLogoError(new Error('x'), text.failed)).toBe(text.failed);
  });
});
