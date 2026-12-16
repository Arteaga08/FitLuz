'use client';

import { CaretRightIcon } from '@/components/icons/glyphs/CaretRightIcon';
import { GearIcon } from '@/components/icons/glyphs/GearIcon';
import { ShieldCheckIcon } from '@/components/icons/glyphs/ShieldCheckIcon';
import { ShieldWarningIcon } from '@/components/icons/glyphs/ShieldWarningIcon';
import { UserIcon } from '@/components/icons/glyphs/UserIcon';
import { useEffect, useState } from 'react';
import { preloadSettings, SettingsDialog } from '@/components/settings/SettingsDialog';
import { preloadWhenIdle } from '@/components/ui/deferred';
import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import { SignOutButton } from './SignOutButton';

const { account } = messages.owner;
const row = 'flex w-full items-center gap-3.5 border-t border-border py-3.5';

type Account = { clinicName: string; email: string; twoFactorEnabled: boolean };

const AccountButton = ({ account: { clinicName, email, twoFactorEnabled } }: { account: Account }) => {
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => preloadWhenIdle(preloadSettings), []);

  return (
    <>
      <button
        type="button"
        aria-label={account.open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-raised hover:bg-border"
      >
        <UserIcon weight="bold" size={20} aria-hidden="true" />
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={clinicName || account.title}
        className="mt-[72px] mr-[max(12px,calc((100vw-1200px)/2+24px))] mb-auto ml-auto !w-[min(340px,calc(100vw-24px))]"
      >
        <p className="pb-3 break-all text-muted">{email}</p>
        <p className={row}>
          {twoFactorEnabled ? (
            <ShieldCheckIcon weight="bold" size={20} aria-hidden="true" className="shrink-0 text-success" />
          ) : (
            <ShieldWarningIcon weight="bold" size={20} aria-hidden="true" className="shrink-0 text-warning" />
          )}
          <span className="text-[0.8125rem] font-semibold">{twoFactorEnabled ? account.twoFactor : account.twoFactorOff}</span>
        </p>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setSettingsOpen(true);
          }}
          className={`${row} text-left`}
        >
          <GearIcon weight="bold" size={20} aria-hidden="true" />
          <span className="flex-1 font-semibold">{account.settings}</span>
          <CaretRightIcon weight="bold" size={16} aria-hidden="true" />
        </button>
        <p className={`${row} text-[0.8125rem] text-muted`}>{account.password}</p>
        <div className={row}>
          <SignOutButton />
        </div>
      </Dialog>
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
};

export { AccountButton };
export type { Account };
