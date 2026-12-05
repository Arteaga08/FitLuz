import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStubStorage } from '../../src/integrations/storage/stubStorage';
import { AuditLog } from '../../src/models/AuditLog';
import { Settings } from '../../src/models/Settings';
import { createSettingsLogoService } from '../../src/services/settingsLogoService';
import { createSettingsService } from '../../src/services/settingsService';
import { buildImage } from '../helpers/libraryFixtures';
import { TEST_ACTOR, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('settings_logo_service_test');

const build = () => {
  const audit = createTestAudit();
  const storage = createStubStorage();
  const logger = { warn: vi.fn() };
  return {
    storage,
    logger,
    logos: createSettingsLogoService({ storage, audit, logger }),
    settings: createSettingsService({ audit }),
  };
};

const file = () => ({ buffer: buildImage('png', 100) });
const storedLogo = async () => Settings.findOne({ key: 'main' }).select('+logoPublicId');

afterEach(() => vi.restoreAllMocks());

describe('settingsLogoService.setLogo', () => {
  it('uploads to the branding folder, even when no settings exist yet, and GET /settings shows the url', async () => {
    const { logos, settings, storage } = build();
    const dto = await logos.setLogo(file(), TEST_ACTOR);

    expect(storage.uploaded).toHaveLength(1);
    expect(storage.uploaded[0]?.publicId).toMatch(/^branding\//);
    expect(dto.logo).toBe(storage.uploaded[0]?.url);
    expect((await settings.get()).logo).toBe(storage.uploaded[0]?.url);
  });

  it('never exposes the storage id in the DTO', async () => {
    const { logos } = build();
    const dto = await logos.setLogo(file(), TEST_ACTOR);
    expect(Object.keys(dto)).not.toContain('logoPublicId');
    expect(Object.keys(dto)).not.toContain('publicId');
    expect((await storedLogo())?.logoPublicId).toMatch(/^branding\//);
  });

  it('keeps the other settings untouched', async () => {
    const { logos, settings } = build();
    await settings.update({ clinicName: 'Consultorio Luz', defaultFeeCents: 50_000 }, TEST_ACTOR);
    const dto = await logos.setLogo(file(), TEST_ACTOR);
    expect(dto).toMatchObject({ clinicName: 'Consultorio Luz', defaultFeeCents: 50_000 });
  });

  it('replaces the logo and deletes the previous file', async () => {
    const { logos, storage } = build();
    await logos.setLogo(file(), TEST_ACTOR);
    const first = storage.uploaded[0];
    const dto = await logos.setLogo(file(), TEST_ACTOR);

    expect(dto.logo).toBe(storage.uploaded[1]?.url);
    expect(storage.removed).toEqual([first?.publicId]);
  });

  it('deletes the new upload and keeps the current logo when saving fails', async () => {
    const { logos, storage } = build();
    await logos.setLogo(file(), TEST_ACTOR);
    const current = storage.uploaded[0];
    vi.spyOn(Settings, 'findOneAndUpdate').mockRejectedValueOnce(new Error('db down'));

    await expect(logos.setLogo(file(), TEST_ACTOR)).rejects.toThrow('db down');
    expect(storage.removed).toEqual([storage.uploaded[1]?.publicId]);
    expect((await storedLogo())?.logo).toBe(current?.url);
  });

  it('still succeeds when deleting the previous file fails, logging only its public id', async () => {
    const { logos, storage, logger } = build();
    await logos.setLogo(file(), TEST_ACTOR);
    const previous = storage.uploaded[0]?.publicId;
    storage.remove = vi.fn().mockRejectedValue(new Error('provider says: api_secret=hunter2'));

    const dto = await logos.setLogo(file(), TEST_ACTOR);
    expect(dto.logo).toBe(storage.uploaded[1]?.url);
    expect(logger.warn).toHaveBeenCalledWith({ publicId: previous }, expect.any(String));
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain('hunter2');
  });
});

describe('settingsLogoService.removeLogo', () => {
  it('clears the logo and deletes the file', async () => {
    const { logos, settings, storage } = build();
    await logos.setLogo(file(), TEST_ACTOR);
    const dto = await logos.removeLogo(TEST_ACTOR);

    expect(dto.logo).toBeNull();
    expect((await settings.get()).logo).toBeNull();
    expect((await storedLogo())?.logoPublicId).toBeNull();
    expect(storage.removed).toEqual([storage.uploaded[0]?.publicId]);
  });

  it('is idempotent with no logo and no settings document: success, nothing removed, nothing audited', async () => {
    const { logos, storage } = build();
    const dto = await logos.removeLogo(TEST_ACTOR);
    expect(dto.logo).toBeNull();
    expect(storage.removed).toEqual([]);
    expect(await AuditLog.countDocuments({ action: 'settings.logo_removed' })).toBe(0);
  });

  it('still succeeds when the provider fails to delete the file', async () => {
    const { logos, storage, logger } = build();
    await logos.setLogo(file(), TEST_ACTOR);
    storage.remove = vi.fn().mockRejectedValue(new Error('boom'));
    expect((await logos.removeLogo(TEST_ACTOR)).logo).toBeNull();
    expect(logger.warn).toHaveBeenCalledTimes(1);
  });
});

describe('settingsLogoService audit', () => {
  it('records the action in the settings module without the url nor the storage id', async () => {
    const { logos, storage } = build();
    await logos.setLogo(file(), TEST_ACTOR);
    await logos.removeLogo(TEST_ACTOR);

    const logs = await AuditLog.find({ action: /^settings\.logo_/ }).sort({ createdAt: 1, _id: 1 }).lean();
    expect(logs.map((log) => log.action)).toEqual(['settings.logo_updated', 'settings.logo_removed']);
    expect(logs.every((log) => log.module === 'settings')).toBe(true);
    const serialized = JSON.stringify(logs);
    expect(serialized).not.toContain('stub.invalid');
    expect(serialized).not.toContain(storage.uploaded[0]?.publicId ?? 'x');
  });
});
