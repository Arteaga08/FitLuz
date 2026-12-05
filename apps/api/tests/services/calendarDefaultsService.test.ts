import { describe, expect, it } from 'vitest';
import { DEFAULT_CALENDAR_LABELS } from '../../src/config/calendar';
import { AuditLog } from '../../src/models/AuditLog';
import { CalendarLabel } from '../../src/models/CalendarLabel';
import { createCalendarDefaultsService } from '../../src/services/calendarDefaultsService';
import { createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('calendar_defaults_service_test');

const service = () => createCalendarDefaultsService({ audit: createTestAudit() });

describe('calendarDefaultsService.seed', () => {
  it('creates the 5 labels with their fixed colors, and 0 the second time', async () => {
    expect(await service().seed()).toEqual({ created: 5, skipped: 0 });
    expect(await service().seed()).toEqual({ created: 0, skipped: 5 });
    expect(await CalendarLabel.countDocuments()).toBe(5);
    const first = DEFAULT_CALENDAR_LABELS[0];
    expect(await CalendarLabel.findOne({ seedKey: first.key })).toMatchObject({ name: first.name, color: first.color });
  });

  it('does not duplicate or overwrite a label she renamed, recolored or archived', async () => {
    await service().seed();
    const label = await CalendarLabel.findOne({ seedKey: 'follow_up' });
    await label?.updateOne({ name: 'Control', color: '#000000', active: false });
    expect(await service().seed()).toEqual({ created: 0, skipped: 5 });
    expect(await CalendarLabel.findOne({ seedKey: 'follow_up' })).toMatchObject({ name: 'Control', color: '#000000', active: false });
    expect(await CalendarLabel.countDocuments()).toBe(5);
  });

  it('reuses a label she already created with the same name, without touching it', async () => {
    await CalendarLabel.create({ name: 'seguimiento', color: '#123456' });
    expect(await service().seed()).toEqual({ created: 4, skipped: 1 });
    expect(await CalendarLabel.countDocuments()).toBe(5);
    const reused = await CalendarLabel.findOne({ nameKey: 'seguimiento' });
    expect(reused?.color).toBe('#123456');
    expect(reused?.seedKey).toBeUndefined();
  });

  it('audits one entry per run with only the count', async () => {
    await service().seed();
    const entry = await AuditLog.findOne({ action: 'calendar_label.seeded' });
    expect(entry).toMatchObject({ module: 'calendar', actorType: 'system', after: { created: 5 } });
    expect(JSON.stringify(entry)).not.toContain('Primera');
  });
});
