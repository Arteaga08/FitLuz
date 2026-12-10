'use client';

import { CaretRightIcon, GearIcon, ShieldCheckIcon, UserIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import { SignOutButton } from './SignOutButton';

const { account } = messages.owner;
const row = 'flex w-full items-center gap-3.5 border-t border-border py-3.5';

type Account = { clinicName: string; email: string };

const AccountButton = ({ account: { clinicName, email } }: { account: Account }) => {
  const [open, setOpen] = useState(false);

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
          <ShieldCheckIcon weight="bold" size={20} aria-hidden="true" className="shrink-0 text-success" />
          <span className="text-[0.8125rem] font-semibold">{account.twoFactor}</span>
        </p>
        <button type="button" disabled className={`${row} text-left`}>
          <GearIcon weight="bold" size={20} aria-hidden="true" />
          <span className="flex-1 font-semibold">{account.settings}</span>
          <span className="text-[0.8125rem] font-semibold">{messages.common.soon}</span>
          <CaretRightIcon weight="bold" size={16} aria-hidden="true" />
        </button>
        <p className={`${row} text-[0.8125rem] text-muted`}>{account.password}</p>
        <div className={row}>
          <SignOutButton />
        </div>
      </Dialog>
    </>
  );
};

export { AccountButton };
export type { Account };
