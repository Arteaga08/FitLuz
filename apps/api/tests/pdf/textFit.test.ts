import { describe, expect, it } from 'vitest';
import { fitName, fitWord } from '../../src/pdf/textFit';

const label = { width: 86, size: 18, minSize: 10.5, charWidth: 0.46 };

describe('fitWord', () => {
  it('keeps the design size when every word fits the column', () => {
    expect(fitWord('Colación 2', label).size).toBe(18);
  });

  it('shrinks the letter so a long word stays inside the column', () => {
    for (const word of ['Postentrenamiento', 'Preentrenamiento']) {
      const { size, split } = fitWord(word, label);
      expect(word.length * size * label.charWidth).toBeLessThanOrEqual(label.width);
      expect(split(word)).toEqual([word]);
    }
  });

  it('cuts the word when even the smallest letter is not enough', () => {
    const word = 'Supercalifragilisticoespialidoso';
    const { size, split } = fitWord(word, label);
    expect(size).toBe(10.5);
    expect(split(word).join('')).toBe(word);
    for (const part of split(word)) expect(part.length * size * label.charWidth).toBeLessThanOrEqual(label.width);
  });
});

describe('fitName', () => {
  it('keeps the large letter for a short name and steps down for long ones', () => {
    expect(fitName('Ana López')).toBe(54);
    expect(fitName('Zafiro Quetzalcoatl Núñez')).toBe(54);
    expect(fitName('María Guadalupe del Carmen Hernández Villaseñor')).toBeLessThan(54);
    expect(fitName(`${'Guadalupe '.repeat(8)}${'Villaseñor '.repeat(7)}`)).toBe(22);
  });
});
