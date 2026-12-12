import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Settings } from '../../src/models/Settings';
import { createSettingsService } from '../../src/services/settingsService';
import { TEST_ACTOR, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('settings_service_test');

const service = () => createSettingsService({ audit: createTestAudit() });

describe('settingsService', () => {
  it('creates the singleton with defaults on first read', async () => {
    expect(await service().get()).toEqual({
      practitionerName: '',
      clinicName: '',
      primaryColor: null,
      defaultFeeCents: 0,
      waMessageTemplate: '',
      dailyDigestHour: 7,
      appointmentLeadMinutes: 30,
      logo: null,
      theme: 'ultravioleta',
    });
    expect(await Settings.countDocuments()).toBe(1);
  });

  it('survives two simultaneous first reads', async () => {
    const s = service();
    await Promise.all([s.get(), s.get()]);
    expect(await Settings.countDocuments()).toBe(1);
  });

  it('updates only the sent fields and audits just their names', async () => {
    const s = service();
    await s.update({ clinicName: 'Consultorio Luz', defaultFeeCents: 80000 }, TEST_ACTOR);
    const result = await s.update({ primaryColor: '#112233' }, TEST_ACTOR);
    expect(result).toMatchObject({ clinicName: 'Consultorio Luz', defaultFeeCents: 80000, primaryColor: '#112233' });
    const entries = await AuditLog.find({ action: 'settings.updated' }).sort({ createdAt: 1 });
    expect(entries).toHaveLength(2);
    expect(entries[1]?.after).toEqual({ fields: ['primaryColor'] });
    expect(entries[1]?.actorId?.toString()).toBe(TEST_ACTOR.actorId);
  });

  it('saves the theme and reads the default from a document written before it existed', async () => {
    const s = service();
    expect((await s.update({ theme: 'tiza' }, TEST_ACTOR)).theme).toBe('tiza');
    await Settings.collection.updateOne({ key: 'main' }, { $unset: { theme: '' } });
    expect((await s.get()).theme).toBe('ultravioleta');
  });

  it('exposes only the clinic name for public pages, without creating anything', async () => {
    const s = service();
    expect(await s.getPublicBranding()).toEqual({ clinicName: '' });
    expect(await Settings.countDocuments()).toBe(0);
    await s.update({ clinicName: 'Consultorio Luz' }, TEST_ACTOR);
    expect(await s.getPublicBranding()).toEqual({ clinicName: 'Consultorio Luz' });
  });
});
