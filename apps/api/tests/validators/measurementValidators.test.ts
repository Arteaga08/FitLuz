import { describe, expect, it } from 'vitest';
import {
  compareQuerySchema,
  createMeasurementSchema,
  exportPatientsQuerySchema,
  listMeasurementsQuerySchema,
  seriesQuerySchema,
  updateMeasurementSchema,
} from '../../src/validators/measurementValidators';
import {
  createMetricDefinitionSchema,
  listMetricDefinitionsQuerySchema,
  updateMetricDefinitionSchema,
} from '../../src/validators/metricDefinitionValidators';

type Schema = { validate: (value: unknown, options: object) => { value: any; error?: Error } };
const validate = (schema: Schema, value: unknown) => schema.validate(value, { abortEarly: false, stripUnknown: true, convert: true });
const message = (schema: Schema, value: unknown) => validate(schema, value).error?.message;
const base = { date: '2026-11-20', weightKg: 70 };
const id = 'a'.repeat(24);

describe('createMeasurementSchema', () => {
  it('accepts a minimal record and strips bmi and the height copy', () => {
    const { value, error } = validate(createMeasurementSchema, { ...base, bmi: 99, heightCmSnapshot: 1, extra: 'x' });
    expect(error).toBeUndefined();
    expect(value).toEqual(base);
  });

  it('requires date and weight with friendly messages', () => {
    expect(message(createMeasurementSchema, { weightKg: 70 })).toBe('Escribe la fecha del registro.');
    expect(message(createMeasurementSchema, { date: '2026-11-20' })).toBe('Escribe el peso (kg).');
  });

  it('rejects impossible, malformed, pre-2000 and future dates', () => {
    expect(message(createMeasurementSchema, { ...base, date: '2026-02-30' })).toBe('Escribe una fecha válida.');
    expect(message(createMeasurementSchema, { ...base, date: '20/11/2026' })).toBe('Escribe una fecha válida.');
    expect(message(createMeasurementSchema, { ...base, date: '1999-12-31' })).toBe('Escribe una fecha válida.');
    expect(message(createMeasurementSchema, { ...base, date: '2999-01-01' })).toBe('La fecha no puede ser futura.');
    expect(validate(createMeasurementSchema, { ...base, date: '2000-01-01' }).error).toBeUndefined();
  });

  it('enforces ranges at their edges', () => {
    expect(message(createMeasurementSchema, { ...base, weightKg: 19.99 })).toBe('Revisa el peso (kg).');
    expect(message(createMeasurementSchema, { ...base, weightKg: 350.01 })).toBe('Revisa el peso (kg).');
    expect(validate(createMeasurementSchema, { ...base, weightKg: 20 }).error).toBeUndefined();
    expect(validate(createMeasurementSchema, { ...base, weightKg: 350 }).error).toBeUndefined();
    expect(message(createMeasurementSchema, { ...base, waistCm: 29 })).toBe('Revisa cintura (cm).');
  });

  it('validates abdomen like waist and hip: 30 to 250 cm', () => {
    expect(validate(createMeasurementSchema, { ...base, abdomenCm: 30 }).error).toBeUndefined();
    expect(validate(createMeasurementSchema, { ...base, abdomenCm: 250 }).error).toBeUndefined();
    expect(message(createMeasurementSchema, { ...base, abdomenCm: 29.9 })).toBe('Revisa abdomen (cm).');
    expect(message(createMeasurementSchema, { ...base, abdomenCm: 250.1 })).toBe('Revisa abdomen (cm).');
    expect(validate(createMeasurementSchema, { ...base, abdomenCm: null }).error).toBeDefined();
  });

  it('allows up to 2 decimals and rejects more', () => {
    expect(validate(createMeasurementSchema, { ...base, weightKg: 70.55 }).error).toBeUndefined();
    expect(message(createMeasurementSchema, { ...base, weightKg: 70.555 })).toBe('Revisa el peso (kg).');
  });

  it('requires an integer body age', () => {
    expect(validate(createMeasurementSchema, { ...base, bodyAge: 35 }).error).toBeUndefined();
    expect(message(createMeasurementSchema, { ...base, bodyAge: 35.5 })).toBe('Revisa edad corporal (años).');
  });

  it('accepts both calorie metrics as integers inside their range', () => {
    expect(validate(createMeasurementSchema, { ...base, basalMetabolismKcal: 1450, dailyCaloriesKcal: 1800 }).error).toBeUndefined();
    expect(message(createMeasurementSchema, { ...base, basalMetabolismKcal: 499 })).toBe('Revisa metabolismo basal (kcal).');
    expect(message(createMeasurementSchema, { ...base, dailyCaloriesKcal: 1800.5 })).toBe('Revisa calorías diarias (kcal).');
  });

  it('does not accept null on create', () => {
    expect(validate(createMeasurementSchema, { ...base, waistCm: null }).error).toBeDefined();
  });

  it('validates custom values: ids, range, duplicates and the 20 cap', () => {
    expect(validate(createMeasurementSchema, { ...base, custom: [{ definitionId: id, value: -5.5 }] }).error).toBeUndefined();
    expect(message(createMeasurementSchema, { ...base, custom: [{ definitionId: 'zz', value: 1 }] })).toBe('Revisa los valores de tus métricas.');
    expect(message(createMeasurementSchema, { ...base, custom: [{ definitionId: id, value: 1_000_001 }] })).toBe('Revisa los valores de tus métricas.');
    expect(
      message(createMeasurementSchema, { ...base, custom: [{ definitionId: id, value: 1 }, { definitionId: id, value: 2 }] }),
    ).toBe('Una métrica no puede repetirse en el mismo registro.');
    const many = Array.from({ length: 21 }, (_, index) => ({ definitionId: index.toString(16).padStart(24, '0'), value: 1 }));
    expect(message(createMeasurementSchema, { ...base, custom: many })).toBe('Puedes registrar hasta 20 métricas propias por registro.');
  });

  it('limits notes to 1000 characters and rejects markup', () => {
    expect(validate(createMeasurementSchema, { ...base, notes: 'a'.repeat(1000) }).error).toBeUndefined();
    expect(message(createMeasurementSchema, { ...base, notes: 'a'.repeat(1001) })).toBe('Escribe máximo 1000 caracteres en las notas.');
    expect(message(createMeasurementSchema, { ...base, notes: '<script>x</script>' })).toBe('No uses etiquetas ni código HTML en este campo.');
    expect(validate(createMeasurementSchema, { ...base, notes: 'TA <120/80' }).error).toBeUndefined();
  });
});

describe('updateMeasurementSchema', () => {
  it('requires at least one change', () => {
    expect(message(updateMeasurementSchema, {})).toBe('No hay cambios que guardar.');
    expect(message(updateMeasurementSchema, { bmi: 5 })).toBe('No hay cambios que guardar.');
  });

  it('allows null on optional fields but not on weight or date', () => {
    const { value, error } = validate(updateMeasurementSchema, { waistCm: null, notes: null, custom: null });
    expect(error).toBeUndefined();
    expect(value).toEqual({ waistCm: null, notes: null, custom: null });
    expect(validate(updateMeasurementSchema, { weightKg: null }).error).toBeDefined();
    expect(validate(updateMeasurementSchema, { date: null }).error).toBeDefined();
  });

  it('clears abdomen with null and keeps its range on update', () => {
    expect(validate(updateMeasurementSchema, { abdomenCm: null }).value).toEqual({ abdomenCm: null });
    expect(message(updateMeasurementSchema, { abdomenCm: 10 })).toBe('Revisa abdomen (cm).');
  });

  it('keeps the same range and future-date rules', () => {
    expect(message(updateMeasurementSchema, { weightKg: 10 })).toBe('Revisa el peso (kg).');
    expect(message(updateMeasurementSchema, { date: '2999-01-01' })).toBe('La fecha no puede ser futura.');
  });
});

describe('query schemas', () => {
  it('list: string paging and valid day bounds', () => {
    expect(validate(listMeasurementsQuerySchema, { page: '2', limit: '10', from: '2026-01-01', to: '2026-02-01', sort: 'x' }).value).toEqual({
      page: '2',
      limit: '10',
      from: '2026-01-01',
      to: '2026-02-01',
    });
    expect(message(listMeasurementsQuerySchema, { from: '2026-02-30' })).toBe('Escribe una fecha válida.');
  });

  it('series: base key or custom:<hex24>, required', () => {
    expect(validate(seriesQuerySchema, { metric: 'waistCm' }).error).toBeUndefined();
    expect(validate(seriesQuerySchema, { metric: 'abdomenCm' }).error).toBeUndefined();
    expect(validate(seriesQuerySchema, { metric: 'bmi', from: '2026-01-01' }).error).toBeUndefined();
    expect(validate(seriesQuerySchema, { metric: `custom:${id}` }).error).toBeUndefined();
    expect(message(seriesQuerySchema, {})).toBe('Elige la métrica que quieres ver.');
    expect(message(seriesQuerySchema, { metric: 'shoeSize' })).toBe('Elige la métrica que quieres ver.');
    expect(message(seriesQuerySchema, { metric: 'custom:xyz' })).toBe('Elige la métrica que quieres ver.');
    expect(message(seriesQuerySchema, { metric: 'weightKg|x' })).toBe('Elige la métrica que quieres ver.');
  });

  it('compare: from and to are required', () => {
    expect(validate(compareQuerySchema, { from: '2026-01-01', to: '2026-02-01' }).error).toBeUndefined();
    expect(message(compareQuerySchema, { from: '2026-01-01' })).toBe('Elige las dos fechas que quieres comparar.');
  });

  it('patients export: same filters as the list, nothing else', () => {
    const { value, error } = validate(exportPatientsQuerySchema, { search: 'ana', status: 'inactive', tagId: id, page: '3', limit: '5' });
    expect(error).toBeUndefined();
    expect(value).toEqual({ search: 'ana', status: 'inactive', tagId: id });
    expect(message(exportPatientsQuerySchema, { status: 'x' })).toBe('Revisa los filtros de la búsqueda.');
  });
});

describe('metric definition schemas', () => {
  it('create: label 1–40 trimmed and unit 1–15', () => {
    expect(validate(createMetricDefinitionSchema, { label: '  Pliegue ', unit: ' mm ' }).value).toEqual({ label: 'Pliegue', unit: 'mm' });
    expect(message(createMetricDefinitionSchema, { unit: 'mm' })).toBe('Escribe el nombre de la métrica.');
    expect(message(createMetricDefinitionSchema, { label: 'a' })).toBe('Escribe la unidad de la métrica, por ejemplo mm.');
    expect(validate(createMetricDefinitionSchema, { label: 'a'.repeat(40), unit: 'u'.repeat(15) }).error).toBeUndefined();
    expect(message(createMetricDefinitionSchema, { label: 'a'.repeat(41), unit: 'u' })).toContain('demasiado largo');
    expect(message(createMetricDefinitionSchema, { label: 'a', unit: 'u'.repeat(16) })).toContain('demasiado larga');
  });

  it('update: label and active only; the unit is stripped', () => {
    expect(validate(updateMetricDefinitionSchema, { label: 'Nuevo', unit: 'cm', active: false }).value).toEqual({ label: 'Nuevo', active: false });
    expect(message(updateMetricDefinitionSchema, { unit: 'cm' })).toBe('No hay cambios que guardar.');
    expect(message(updateMetricDefinitionSchema, {})).toBe('No hay cambios que guardar.');
  });

  it('list: includeArchived is a boolean', () => {
    expect(validate(listMetricDefinitionsQuerySchema, { includeArchived: 'true' }).value).toEqual({ includeArchived: true });
    expect(message(listMetricDefinitionsQuerySchema, { includeArchived: 'maybe' })).toBe('Revisa los filtros de la búsqueda.');
  });
});
