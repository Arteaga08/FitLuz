import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { checkImageFile, toPhotoError } from './imageFile';

const MB = 1024 * 1024;
const file = (type: string, size: number) => ({ type, size });
const text = messages.library.photo;

describe('checkImageFile', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts a %s of up to 2 MB', (type) => {
    expect(checkImageFile(file(type, 2 * MB))).toBeNull();
    expect(checkImageFile(file(type, 2 * MB + 1))).toBe(text.tooHeavy(2));
  });

  it('gives a GIF up to 5 MB', () => {
    expect(checkImageFile(file('image/gif', 5 * MB))).toBeNull();
    expect(checkImageFile(file('image/gif', 5 * MB + 1))).toBe(text.tooHeavy(5));
  });

  it.each(['image/svg+xml', 'image/heic', 'application/pdf', ''])('rejects %j', (type) => {
    expect(checkImageFile(file(type, 10))).toBe(text.wrongType);
  });
});

describe('toPhotoError', () => {
  it.each([
    [413, text.serverTooHeavy],
    [429, text.tooMany],
    [502, text.failed],
    [400, 'Ese archivo no es una imagen.'],
  ])('explains a %i', (status, expected) => {
    expect(toPhotoError(new ApiError('Ese archivo no es una imagen.', status))).toBe(expected);
  });
});
