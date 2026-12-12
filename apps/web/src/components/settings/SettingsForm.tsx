'use client';

import type { SettingsDto } from '@app/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/ToastProvider';
import { settingsApi } from '@/lib/api/settings';
import { toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { changesOf, fieldsOf, problemsOf, type SettingsFields } from '@/lib/settings/settingsForm';
import { ColorField } from './ColorField';
import { LogoField } from './LogoField';
import { PanelRows, SettingsPanels, type PanelId } from './SettingsPanels';
import { ThemePicker } from './ThemePicker';
import { useBrandPreview } from './useBrandPreview';
import { useThemePreview } from './useThemePreview';
import { WhatsappField } from './WhatsappField';

const text = messages.settings;

type SettingsFormProps = { initial: SettingsDto; onClose: () => void };

const SettingsForm = ({ initial, onClose }: SettingsFormProps) => {
  const router = useRouter();
  const notify = useToast();
  const [settings, setSettings] = useState(initial);
  const [fields, setFields] = useState<SettingsFields>(() => fieldsOf(initial));
  const [problems, setProblems] = useState<ReturnType<typeof problemsOf>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [panel, setPanel] = useState<PanelId | null>(null);
  useThemePreview(fields.theme);
  useBrandPreview(fields.color, fields.theme);

  // Typing in a field takes its problem away: it is checked again on save.
  const set = <Key extends keyof SettingsFields>(key: Key, value: SettingsFields[Key]) => {
    setFields((current) => ({ ...current, [key]: value }));
    setProblems((current) => Object.fromEntries(Object.entries(current).filter(([name]) => name !== key)));
  };

  const submit = async () => {
    setError('');
    const found = problemsOf(fields);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    const changes = changesOf(settings, fields);
    if (Object.keys(changes).length === 0) return onClose();
    setSaving(true);
    try {
      await settingsApi.update(changes);
      notify(text.saved);
      // The shell reads her name and color on the server.
      router.refresh();
      onClose();
    } catch (failure) {
      setError(toErrorMessage(failure));
      setSaving(false);
    }
  };

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="flex flex-col gap-4"
      >
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField label={text.practitionerName} value={fields.practitionerName} error={problems.practitionerName} onChange={(event) => set('practitionerName', event.target.value)} />
          <TextField label={text.clinicName} value={fields.clinicName} error={problems.clinicName} onChange={(event) => set('clinicName', event.target.value)} />
          <TextField label={text.fee} inputMode="decimal" placeholder={text.feePlaceholder} value={fields.fee} error={problems.fee} onChange={(event) => set('fee', event.target.value)} />
          <LogoField logo={settings.logo} onChanged={setSettings} />
        </div>
        <ThemePicker value={fields.theme} onChange={(theme) => set('theme', theme)} />
        <ColorField value={fields.color} theme={fields.theme} onChange={(color) => set('color', color)} />
        <WhatsappField value={fields.waBody} error={problems.waBody} onChange={(value) => set('waBody', value)} />
        <PanelRows onOpen={setPanel} />
        {error && <InlineError>{error}</InlineError>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            {text.cancel}
          </Button>
          <Button type="submit" loading={saving} loadingText={text.saving}>
            {text.save}
          </Button>
        </div>
      </form>
      <SettingsPanels open={panel} settings={settings} onSaved={setSettings} onClose={() => setPanel(null)} />
    </>
  );
};

export { SettingsForm };
