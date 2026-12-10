'use client';

import { CaretRightIcon, GearIcon, ShieldCheckIcon, SignOutIcon, UserIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';

const { account } = messages.owner;
const row = 'flex w-full items-center gap-3.5 border-t border-border py-3.5';

// The clinic name, the email and "Salir" are wired to the API with the owner's sign-in.
const AccountButton = () => {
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
        title={account.title}
        className="mt-[72px] mr-[max(12px,calc((100vw-1200px)/2+24px))] mb-auto ml-auto !w-[min(340px,calc(100vw-24px))]"
      >
        <p className={`${row} border-t-0`}>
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
          <button
            type="button"
            disabled
            className="flex h-11 items-center gap-2 rounded-control border-[1.5px] border-border px-4 text-sm font-semibold"
          >
            <SignOutIcon weight="bold" size={18} aria-hidden="true" />
            {account.signOut}
          </button>
        </div>
      </Dialog>
    </>
  );
};

export { AccountButton };
