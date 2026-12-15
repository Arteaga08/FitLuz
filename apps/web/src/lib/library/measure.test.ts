import { describe, expect, it } from 'vitest';
import { suggestMeasure } from './measure';

describe('suggestMeasure', () => {
  it('suggests time for cardio and mobility, ignoring case and accents', () => {
    expect(suggestMeasure('Cardio')).toBe('time');
    expect(suggestMeasure('MOVILIDAD')).toBe('time');
  });

  it('suggests reps and weight for everything else, and when there is no category', () => {
    expect(suggestMeasure('Pecho')).toBe('reps_weight');
    expect(suggestMeasure('Abdomen')).toBe('reps_weight');
    expect(suggestMeasure(undefined)).toBe('reps_weight');
  });
});
