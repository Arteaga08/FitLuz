import { describe, expect, it } from 'vitest';
import { baseMimeType, pickMimeType } from './videoRecording';

describe('videoRecording', () => {
  it('prefers mp4 when the browser can record it', () => {
    expect(pickMimeType(() => true)).toBe('video/mp4');
  });

  it('falls back to webm, best codec first', () => {
    expect(pickMimeType((type) => type.startsWith('video/webm'))).toBe('video/webm;codecs=vp9,opus');
    expect(pickMimeType((type) => type === 'video/webm')).toBe('video/webm');
  });

  it('returns null when nothing is supported', () => {
    expect(pickMimeType(() => false)).toBeNull();
  });

  it('drops the codecs from a type', () => {
    expect(baseMimeType('video/webm;codecs=vp9,opus')).toBe('video/webm');
    expect(baseMimeType('video/mp4')).toBe('video/mp4');
  });
});
