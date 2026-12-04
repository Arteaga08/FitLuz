import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Food } from '../../src/models/Food';
import { createFoodService } from '../../src/services/foodService';
import { TEST_ACTOR, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('food_service_test');

const service = () => createFoodService({ audit: createTestAudit() });
const missingId = () => new Types.ObjectId().toString();

describe('foodService.create', () => {
  it('saves a food with its default portion, trimmed', async () => {
    const dto = await service().create({ name: '  Aguacate ', defaultPortion: ' 1/2 pieza ' }, TEST_ACTOR);
    expect(dto).toEqual({ id: expect.any(String), name: 'Aguacate', defaultPortion: '1/2 pieza' });
  });

  it('defaults the portion to empty', async () => {
    expect((await service().create({ name: 'Pollo' }, TEST_ACTOR)).defaultPortion).toBe('');
  });

  it('answers 409 for a repeated name ignoring case and accents', async () => {
    const s = service();
    await s.create({ name: 'Plátano' }, TEST_ACTOR);
    await expect(s.create({ name: 'PLATANO' }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ya tienes ese alimento guardado.',
    });
  });
});

describe('foodService.list', () => {
  const seed = async () => {
    const s = service();
    for (const name of ['Aguacate', 'Arroz', 'Pechuga de pollo', 'Frijoles', 'Tortilla de maíz']) {
      await s.create({ name, defaultPortion: '1 porción' }, TEST_ACTOR);
    }
    return s;
  };

  it('autocompletes by a fragment anywhere in the name, ignoring accents and case, sorted by name', async () => {
    const s = await seed();
    expect((await s.list({ search: 'aguac' })).items.map((item) => item.name)).toEqual(['Aguacate']);
    expect((await s.list({ search: 'MAIZ' })).items.map((item) => item.name)).toEqual(['Tortilla de maíz']);
    expect((await s.list({ search: 'AR' })).items.map((item) => item.name)).toEqual(['Arroz']);
    expect((await s.list({ search: 'ort' })).items.map((item) => item.name)).toEqual(['Tortilla de maíz']);
    expect((await s.list({ search: 'de ' })).items.map((item) => item.name)).toEqual(['Pechuga de pollo', 'Tortilla de maíz']);
    expect((await s.list({})).items.map((item) => item.name)).toEqual([
      'Aguacate',
      'Arroz',
      'Frijoles',
      'Pechuga de pollo',
      'Tortilla de maíz',
    ]);
  });

  it('treats regex characters as plain text', async () => {
    const s = await seed();
    await s.create({ name: 'Pan (integral)' }, TEST_ACTOR);
    expect((await s.list({ search: '(integral)' })).items.map((item) => item.name)).toEqual(['Pan (integral)']);
    expect((await s.list({ search: '.*' })).items).toEqual([]);
  });

  it('defaults to 10 results and never returns more than 50', async () => {
    const s = service();
    for (let index = 0; index < 60; index += 1) await s.create({ name: `Alimento ${String(index).padStart(2, '0')}` }, TEST_ACTOR);
    const byDefault = await s.list({});
    expect(byDefault.items).toHaveLength(10);
    expect(byDefault.meta).toEqual({ total: 60, page: 1, limit: 10, pages: 6 });
    expect((await s.list({ limit: '500' })).items).toHaveLength(50);
    expect((await s.list({ limit: '10', page: '2' })).items[0]?.name).toBe('Alimento 10');
  });
});

describe('foodService.update', () => {
  it('edits name and portion, keeping the unique key in step', async () => {
    const s = service();
    const food = await s.create({ name: 'Arroz', defaultPortion: '1 taza' }, TEST_ACTOR);
    expect(await s.update(food.id, { name: 'Arroz integral', defaultPortion: '1/2 taza' }, TEST_ACTOR)).toMatchObject({
      name: 'Arroz integral',
      defaultPortion: '1/2 taza',
    });
    await expect(s.create({ name: 'arroz integral' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
    expect((await s.update(food.id, { defaultPortion: '' }, TEST_ACTOR)).defaultPortion).toBe('');
  });

  it('answers 409 when renaming onto an existing food, and 404 for a malformed or missing id', async () => {
    const s = service();
    await s.create({ name: 'Arroz' }, TEST_ACTOR);
    const other = await s.create({ name: 'Frijoles' }, TEST_ACTOR);
    await expect(s.update(other.id, { name: 'ARROZ' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
    await expect(s.update('nope', { name: 'X' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404, message: 'No encontramos ese alimento.' });
    await expect(s.update(missingId(), { name: 'X' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('foodService.remove', () => {
  it('really deletes the food', async () => {
    const s = service();
    const food = await s.create({ name: 'Arroz' }, TEST_ACTOR);
    await s.remove(food.id, TEST_ACTOR);
    expect(await Food.countDocuments()).toBe(0);
  });

  it('answers 404 for a malformed or missing id', async () => {
    await expect(service().remove('nope', TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    await expect(service().remove(missingId(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('foodService.saveIfMissing', () => {
  it('creates a new food', async () => {
    const dto = await service().saveIfMissing({ name: ' Lentejas ', defaultPortion: '1 taza' });
    expect(dto).toMatchObject({ name: 'Lentejas', defaultPortion: '1 taza' });
    expect(await Food.countDocuments()).toBe(1);
  });

  it('never overwrites an existing food, whatever the case or accents', async () => {
    const s = service();
    const original = await s.create({ name: 'Plátano', defaultPortion: '1 pieza' }, TEST_ACTOR);
    const again = await s.saveIfMissing({ name: 'PLATANO', defaultPortion: '2 piezas' });
    expect(again).toEqual(original);
    const stored = await Food.findById(original.id);
    expect(stored?.name).toBe('Plátano');
    expect(stored?.defaultPortion).toBe('1 pieza');
  });

  it('leaves a single document when the same name is saved concurrently', async () => {
    const s = service();
    const results = await Promise.all(Array.from({ length: 6 }, () => s.saveIfMissing({ name: 'Nopales', defaultPortion: '1 taza' })));
    expect(await Food.countDocuments()).toBe(1);
    expect(new Set(results.map((result) => result.id)).size).toBe(1);
  });
});

describe('foodService audit', () => {
  it('records created, updated and deleted with ids and field names only: never the name', async () => {
    const s = service();
    const food = await s.create({ name: 'Nombre-particular', defaultPortion: 'Porción-particular' }, TEST_ACTOR);
    await s.update(food.id, { name: 'Otro-particular', defaultPortion: 'Otra-particular' }, TEST_ACTOR);
    await s.remove(food.id, TEST_ACTOR);

    const logs = await AuditLog.find({ action: /^food\./ }).sort({ createdAt: 1, _id: 1 }).lean();
    expect(logs.map((log) => log.action)).toEqual(['food.created', 'food.updated', 'food.deleted']);
    expect(logs[1]?.after).toEqual({ fields: ['name', 'defaultPortion'] });
    expect(logs.every((log) => log.module === 'library' && String(log.targetId) === food.id)).toBe(true);
    expect(JSON.stringify(logs)).not.toMatch(/particular/);
  });
});
