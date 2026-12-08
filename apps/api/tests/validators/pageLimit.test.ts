import { describe, expect, it } from 'vitest';
import { listExercisesQuerySchema } from '../../src/validators/exerciseValidators';
import { listFoodsQuerySchema } from '../../src/validators/foodValidators';

describe('library list pages', () => {
  it.each([listExercisesQuerySchema, listFoodsQuerySchema])('refuses an absurd page number (%#)', (schema) => {
    expect(schema.validate({ page: '9'.repeat(30) }).error).toBeDefined();
    expect(schema.validate({ page: '999999' }).error).toBeUndefined();
  });
});
