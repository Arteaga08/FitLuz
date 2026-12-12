import type { CalendarLabelDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { labelNameProblem, sortedLabels } from './labelForm';

const label = (id: string, name: string, active = true): CalendarLabelDto => ({ id, name, color: '#2563EB', active, isCustom: false });
const labels = [label('1', 'Consulta'), label('2', 'Seguimiento', false), label('3', 'Pendiente')];

describe('labelNameProblem', () => {
  it('asks for a name', () => expect(labelNameProblem('   ', labels)).toBe('Escribe el nombre de la etiqueta.'));
  it('rejects a name over 40 letters', () => expect(labelNameProblem('a'.repeat(41), labels)).toContain('40'));
  it('rejects a name another label has, ignoring case, archived ones too', () => {
    expect(labelNameProblem(' consulta ', labels)).toBe('Ya tienes una etiqueta con ese nombre.');
    expect(labelNameProblem('SEGUIMIENTO', labels)).toBe('Ya tienes una etiqueta con ese nombre.');
  });
  it('lets a label keep its own name', () => expect(labelNameProblem('Consulta', labels, '1')).toBeUndefined());
  it('accepts a new name', () => expect(labelNameProblem('Revisión', labels)).toBeUndefined());
});

describe('sortedLabels', () => {
  it('puts the archived ones last and keeps the rest in order', () => {
    expect(sortedLabels(labels).map((item) => item.id)).toEqual(['1', '3', '2']);
  });
});
