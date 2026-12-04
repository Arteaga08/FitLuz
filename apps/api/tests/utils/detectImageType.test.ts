import { describe, expect, it } from 'vitest';
import { detectImageType } from '../../src/utils/detectImageType';

const bytes = (...values: number[]): Buffer => Buffer.from(values);
const ascii = (text: string): number[] => [...Buffer.from(text, 'ascii')];

const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00);
const GIF87 = bytes(...ascii('GIF87a'), 0x01, 0x00);
const GIF89 = bytes(...ascii('GIF89a'), 0x01, 0x00);
const WEBP = bytes(...ascii('RIFF'), 0x24, 0x00, 0x00, 0x00, ...ascii('WEBP'), ...ascii('VP8 '));

describe('detectImageType', () => {
  it.each([
    ['jpeg', JPEG],
    ['png', PNG],
    ['gif', GIF87],
    ['gif', GIF89],
    ['webp', WEBP],
  ])('detects a real %s by its signature', (expected, buffer) => {
    expect(detectImageType(buffer)).toBe(expected);
  });

  it('goes by the bytes, not by a file name: a PNG named .jpg is still a png', () => {
    expect(detectImageType(PNG)).toBe('png');
  });

  it.each([
    ['HTML', Buffer.from('<!doctype html><script>alert(1)</script>')],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')],
    ['PDF', Buffer.from('%PDF-1.7\n')],
    ['plain text', Buffer.from('hola, esto no es una imagen')],
  ])('rejects %s', (_label, buffer) => {
    expect(detectImageType(buffer)).toBeNull();
  });

  it('rejects empty and too-short buffers', () => {
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
    expect(detectImageType(bytes(0xff, 0xd8, 0xff))).not.toBeNull();
    expect(detectImageType(bytes(0xff, 0xd8))).toBeNull();
    expect(detectImageType(bytes(0x89, 0x50, 0x4e))).toBeNull();
  });

  it('rejects a RIFF container that is not WebP (e.g. WAV)', () => {
    const wav = bytes(...ascii('RIFF'), 0x24, 0x00, 0x00, 0x00, ...ascii('WAVE'), ...ascii('fmt '));
    expect(detectImageType(wav)).toBeNull();
  });

  it('rejects a truncated RIFF header', () => {
    expect(detectImageType(bytes(...ascii('RIFF'), 0x24, 0x00, 0x00, 0x00, ...ascii('WEB')))).toBeNull();
  });

  it('rejects a PNG signature with a corrupted tail', () => {
    expect(detectImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x00))).toBeNull();
  });
});
