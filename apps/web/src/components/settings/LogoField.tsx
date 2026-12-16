'use client';

import type { SettingsDto } from '@app/shared';
import { UploadSimpleIcon } from '@/components/icons/glyphs/UploadSimpleIcon';
import Image from 'next/image';
import { useId, useState } from 'react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { settingsApi } from '@/lib/api/settings';
import { checkLogoFile, LOGO_TYPES, toLogoError } from '@/lib/settings/logoFile';
import { messages } from '@/lib/messages/es-MX';

const text = messages.settings.logo;

type LogoFieldProps = { logo: string | null; onChanged: (settings: SettingsDto) => void };

// The logo is saved as soon as she picks it: it is a file, not a text field of the form.
const LogoField = ({ logo, onChanged }: LogoFieldProps) => {
  const notify = useToast();
  const hintId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (request: () => Promise<SettingsDto>, done: string, fallback: string) => {
    setError('');
    setBusy(true);
    try {
      onChanged(await request());
      notify(done);
    } catch (failure) {
      setError(toLogoError(failure, fallback));
    } finally {
      setBusy(false);
    }
  };

  const choose = (file: File) => {
    const problem = checkLogoFile(file);
    if (problem) return setError(problem);
    return run(() => settingsApi.uploadLogo(file), text.saved, text.failed);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[0.8125rem] font-semibold">{text.label}</span>
      <div className="flex flex-wrap items-center gap-2.5">
        {logo && (
          <Image src={logo} alt={text.alt} width={140} height={44} unoptimized className="h-11 w-auto max-w-[140px] rounded-control bg-white object-contain p-1.5" />
        )}
        {/* The input covers the button, invisible: the keyboard reaches it and a click opens the picker. */}
        <label
          className={buttonClasses(
            'secondary',
            `relative cursor-pointer focus-within:outline-[2.5px] focus-within:outline-offset-2 focus-within:outline-brand-strong ${busy ? 'opacity-45' : 'hover:bg-raised'}`,
          )}
        >
          {!logo && <UploadSimpleIcon weight="bold" size={18} aria-hidden="true" />}
          {busy ? messages.settings.saving : logo ? text.change : text.choose}
          <input
            type="file"
            accept={LOGO_TYPES.join(',')}
            disabled={busy}
            aria-describedby={hintId}
            className="absolute inset-0 cursor-pointer text-[0px] opacity-0 disabled:cursor-not-allowed"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void choose(file);
              // So picking the same file again is noticed.
              event.target.value = '';
            }}
          />
        </label>
        {logo && (
          <Button variant="ghost" disabled={busy} onClick={() => run(settingsApi.removeLogo, text.removed, text.removeFailed)}>
            {text.remove}
          </Button>
        )}
      </div>
      <p id={hintId} className="text-[0.8125rem] text-muted">
        {text.hint}
      </p>
      {error && <InlineError>{error}</InlineError>}
    </div>
  );
};

export { LogoField };
