import { describe, expect, it } from 'vitest';
import { exerciseOutcome, setChangeView } from './outcome';

describe('exerciseOutcome', () => {
  it('names the four cases', () => {
    expect(exerciseOutcome('progressed')).toMatchObject({ kind: 'progressed', chip: 'Progresaste', headline: '¡Felicidades, progresaste en este ejercicio!' });
    expect(exerciseOutcome('same')).toMatchObject({ kind: 'same', headline: 'Igual que tu vez anterior.' });
    expect(exerciseOutcome('regressed')).toMatchObject({ kind: 'regressed', chip: 'Bajaste', headline: 'Esta vez quedaste por debajo de tu vez anterior.' });
    expect(exerciseOutcome(null)).toMatchObject({ kind: 'first', chip: 'Sin vez anterior', headline: 'Es tu primer registro de este ejercicio.' });
  });
});

describe('setChangeView', () => {
  it('has a word for each change, and a dash when there is none', () => {
    expect(setChangeView('up').label).toBe('Subió');
    expect(setChangeView('same').label).toBe('Igual');
    expect(setChangeView('down').label).toBe('Bajó');
    expect(setChangeView('extra').label).toBe('Extra');
    expect(setChangeView(null).label).toBe('—');
  });
});
