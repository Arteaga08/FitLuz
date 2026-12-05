import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { CalendarLabel } from '../../src/models/CalendarLabel';
import { createCalendarLabelService } from '../../src/services/calendarLabelService';
import { TEST_ACTOR, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('calendar_label_service_test');

const labels = () => createCalendarLabelService({ audit: createTestAudit() });
const missingId = () => new Types.ObjectId().toString();

describe('calendarLabelService.create', () => {
  it('creates a label and returns it as a DTO marked as custom', async () => {
    const label = await labels().create({ name: 'Revisión', color: '#112233' }, TEST_ACTOR);
    expect(label).toMatchObject({ name: 'Revisión', color: '#112233', active: true, isCustom: true });
    expect(await CalendarLabel.countDocuments()).toBe(1);
  });

  it('rejects a repeated name ignoring case and accents', async () => {
    await labels().create({ name: 'Revisión', color: '#112233' }, TEST_ACTOR);
    await expect(labels().create({ name: ' REVISION ', color: '#112233' }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ya tienes una etiqueta con ese nombre.',
    });
  });
});

describe('calendarLabelService.list', () => {
  it('hides archived labels unless asked, sorted by name without accents', async () => {
    const s = labels();
    await s.create({ name: 'Zeta', color: '#112233' }, TEST_ACTOR);
    await s.create({ name: 'Ángel', color: '#112233' }, TEST_ACTOR);
    const old = await s.create({ name: 'Bravo', color: '#112233' }, TEST_ACTOR);
    await s.update(old.id, { active: false }, TEST_ACTOR);
    expect((await s.list({ includeArchived: false })).map((l) => l.name)).toEqual(['Ángel', 'Zeta']);
    expect((await s.list({ includeArchived: true })).map((l) => [l.name, l.active])).toEqual([
      ['Ángel', true],
      ['Bravo', false],
      ['Zeta', true],
    ]);
  });

  it('marks seeded labels as not custom', async () => {
    await CalendarLabel.create({ name: 'Seguimiento', seedKey: 'follow_up' });
    expect((await labels().list({ includeArchived: false }))[0]?.isCustom).toBe(false);
  });
});

describe('calendarLabelService.update', () => {
  it('renames, recolors and archives, and keeps nameKey in step', async () => {
    const s = labels();
    const created = await s.create({ name: 'Uno', color: '#112233' }, TEST_ACTOR);
    const updated = await s.update(created.id, { name: 'Dos', color: '#AABBCC', active: false }, TEST_ACTOR);
    expect(updated).toMatchObject({ name: 'Dos', color: '#AABBCC', active: false });
    expect((await CalendarLabel.findById(created.id))?.nameKey).toBe('dos');
  });

  it('rejects renaming to a name already in use', async () => {
    const s = labels();
    await s.create({ name: 'Uno', color: '#112233' }, TEST_ACTOR);
    const two = await s.create({ name: 'Dos', color: '#112233' }, TEST_ACTOR);
    await expect(s.update(two.id, { name: 'uno' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('answers 404 for a malformed or unknown id', async () => {
    await expect(labels().update('nope', { name: 'X' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    await expect(labels().update(missingId(), { name: 'X' }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 404,
      message: 'No encontramos esa etiqueta.',
    });
  });
});

describe('calendarLabelService.assertActive', () => {
  it('passes for an active label', async () => {
    const created = await labels().create({ name: 'Uno', color: '#112233' }, TEST_ACTOR);
    await expect(labels().assertActive(created.id)).resolves.toBeUndefined();
  });

  it('answers 400 for a missing, malformed or archived label', async () => {
    const s = labels();
    await expect(s.assertActive(missingId())).rejects.toMatchObject({ statusCode: 400, message: 'Esa etiqueta ya no existe.' });
    await expect(s.assertActive('nope')).rejects.toMatchObject({ statusCode: 400 });
    const created = await s.create({ name: 'Uno', color: '#112233' }, TEST_ACTOR);
    await s.update(created.id, { active: false }, TEST_ACTOR);
    await expect(s.assertActive(created.id)).rejects.toMatchObject({ statusCode: 400, message: 'Esa etiqueta está archivada.' });
  });
});

describe('calendarLabelService audit', () => {
  it('records ids and field names, never the label name', async () => {
    const s = labels();
    const created = await s.create({ name: 'Secreto médico', color: '#112233' }, TEST_ACTOR);
    await s.update(created.id, { name: 'Otro secreto', active: false }, TEST_ACTOR);
    const entries = await AuditLog.find({ module: 'calendar' }).sort({ createdAt: 1, _id: 1 });
    expect(entries.map((e) => e.action)).toEqual(['calendar_label.created', 'calendar_label.updated']);
    expect(entries[1]).toMatchObject({ targetId: created.id, after: { fields: ['name', 'active'] } });
    expect(JSON.stringify(entries)).not.toContain('secreto');
  });
});
