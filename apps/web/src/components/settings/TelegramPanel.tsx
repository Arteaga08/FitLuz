'use client';

import type { SettingsDto } from '@app/shared';
import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { settingsApi } from '@/lib/api/settings';
import { telegramApi } from '@/lib/api/telegram';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { hourOptions, leadOptions, telegramView } from '@/lib/settings/telegramOptions';
import { PanelLoading } from './PanelLoading';
import { TelegramLink } from './TelegramLink';

const text = messages.settings.telegram;

type TelegramPanelProps = { settings: SettingsDto; onSaved: (settings: SettingsDto) => void; onClose: () => void };

const TelegramPanel = ({ settings, onSaved, onClose }: TelegramPanelProps) => {
  const notify = useToast();
  const [version, setVersion] = useState(0);
  const [hour, setHour] = useState(String(settings.dailyDigestHour));
  const [lead, setLead] = useState(String(settings.appointmentLeadMinutes));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const status = useResource('telegram-status', telegramApi.status, String(version));

  if (!status.data) return status.error ? <LoadError message={status.error} onRetry={status.retry} /> : <PanelLoading label={text.loading} />;

  const save = async () => {
    const changes = {
      ...(Number(hour) !== settings.dailyDigestHour && { dailyDigestHour: Number(hour) }),
      ...(Number(lead) !== settings.appointmentLeadMinutes && { appointmentLeadMinutes: Number(lead) }),
    };
    if (Object.keys(changes).length === 0) return onClose();
    setError('');
    setSaving(true);
    try {
      onSaved(await settingsApi.update(changes));
      notify(text.saved);
      onClose();
    } catch (failure) {
      setError(toErrorMessage(failure) || text.saveFailed);
      setSaving(false);
    }
  };

  return (
    <>
      <TelegramLink status={status.data} onChanged={() => setVersion((current) => current + 1)} />
      {telegramView(status.data) !== 'off' && (
        <>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Select label={text.digest} options={hourOptions()} value={hour} onChange={setHour} />
            <Select label={text.lead} options={leadOptions(settings.appointmentLeadMinutes)} value={lead} onChange={setLead} />
          </div>
          {error && <InlineError>{error}</InlineError>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" disabled={saving} onClick={onClose}>
              {messages.common.cancel}
            </Button>
            <Button loading={saving} loadingText={text.saving} onClick={() => void save()}>
              {text.save}
            </Button>
          </div>
        </>
      )}
    </>
  );
};

export { TelegramPanel };
