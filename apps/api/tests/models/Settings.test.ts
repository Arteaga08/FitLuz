import { describe, expect, it } from 'vitest';
import { Settings } from '../../src/models/Settings';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('settings_model_test');

describe('Settings model', () => {
  it('applies empty defaults and a null logo', async () => {
    const settings = await Settings.create({});
    expect(settings.practitionerName).toBe('');
    expect(settings.clinicName).toBe('');
    expect(settings.primaryColor).toBeNull();
    expect(settings.defaultFeeCents).toBe(0);
    expect(settings.logo).toBeNull();
    expect(settings.theme).toBe('ultravioleta');
  });

  it('rejects a theme that does not exist', async () => {
    await expect(Settings.create({ theme: 'neon' as never })).rejects.toThrow();
  });

  it('is a singleton: a second document is rejected', async () => {
    await Settings.create({});
    await expect(Settings.create({})).rejects.toMatchObject({ code: 11000 });
  });

  it('rejects a fractional fee and a malformed color', async () => {
    await expect(Settings.create({ defaultFeeCents: 10.5 })).rejects.toThrow();
    await expect(Settings.create({ primaryColor: 'blue' })).rejects.toThrow();
  });

  it('keeps the logo storage id out of normal queries', async () => {
    await Settings.create({ logo: 'https://x.test/logo.png', logoPublicId: 'branding/logo' });
    const normal = await Settings.findOne({ key: 'main' });
    expect(normal?.logo).toBe('https://x.test/logo.png');
    expect(normal?.logoPublicId).toBeUndefined();
    const explicit = await Settings.findOne({ key: 'main' }).select('+logoPublicId');
    expect(explicit?.logoPublicId).toBe('branding/logo');
  });
});
