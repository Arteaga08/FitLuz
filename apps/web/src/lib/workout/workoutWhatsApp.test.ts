import { describe, expect, it } from 'vitest';
import { videoMessage, videoUrl } from './workoutWhatsApp';

describe('workoutWhatsApp', () => {
  it('writes the message with the exercise and the day', () => {
    expect(videoMessage('Sentadilla con barra', '2026-12-08')).toBe('Hola, te mando el video de Sentadilla con barra del martes 8 de diciembre.');
  });

  it('opens WhatsApp with the text, without a number', () => {
    const url = videoUrl('Press', '2026-12-08');
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1]!)).toBe('Hola, te mando el video de Press del martes 8 de diciembre.');
  });
});
