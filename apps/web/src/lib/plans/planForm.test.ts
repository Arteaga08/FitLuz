import { describe, expect, it } from 'vitest';
import { messages } from '@/lib/messages/es-MX';
import { defaultPlanForm, validatePlanForm } from './planForm';

const errors = messages.plans.form.errors;
const base = { title: 'Fase 1', startDate: '2026-12-01', endDate: '2026-12-28' };

describe('plan form', () => {
  it('proposes four weeks from today', () => {
    expect(defaultPlanForm('2026-12-10')).toEqual({ title: '', startDate: '2026-12-10', endDate: '2027-01-06' });
  });

  it('asks for a name and for dates in order, up to 182 days', () => {
    expect(validatePlanForm(base)).toEqual({});
    expect(validatePlanForm({ ...base, title: '  ' })).toEqual({ title: errors.title });
    expect(validatePlanForm({ ...base, endDate: '2026-11-30' })).toEqual({ endDate: errors.order });
    expect(validatePlanForm({ ...base, endDate: '2027-05-31' })).toEqual({});
    expect(validatePlanForm({ ...base, endDate: '2027-06-01' })).toEqual({ endDate: errors.tooLong });
  });
});
