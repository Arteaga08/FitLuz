import { describe, expect, it } from 'vitest';
import { Tag } from '../../src/models/Tag';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('tag_model_test');

describe('Tag model', () => {
  it('derives a normalized key and a neutral default color', async () => {
    const tag = await Tag.create({ name: '  Embarazo ' });
    expect(tag.name).toBe('Embarazo');
    expect(tag.nameKey).toBe('embarazo');
    expect(tag.color).toBe('#6B7280');
  });

  it('rejects names that differ only by case or accents', async () => {
    await Tag.create({ name: 'Diabetes tipo 2' });
    await expect(Tag.create({ name: 'DIÁBETES TIPO 2' })).rejects.toMatchObject({ code: 11000 });
  });

  it('rejects colors that are not #RRGGBB', async () => {
    await expect(Tag.create({ name: 'x', color: 'red' })).rejects.toThrow();
  });
});
