'use client';

import { CalendarBlankIcon } from '@/components/icons/glyphs/CalendarBlankIcon';
import { useRef, useState } from 'react';
import { CalendarPanel } from '@/components/ui/CalendarPanel';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';

const text = messages.records;

type DayChooserProps = {
  /** Calendar days, YYYY-MM-DD. */
  min: string;
  max: string;
  /** The day the calendar opens on. */
  initial: string;
  /** Days that get a dot (the ones with a record). */
  marked: (iso: string) => boolean;
  onChoose: (iso: string) => void;
};

// "Elegir día": a small calendar in a modal, never the system one.
const DayChooser = ({ min, max, initial, marked, onChoose }: DayChooserProps) => {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  return (
    <>
      <Button ref={trigger} variant="secondary" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <CalendarBlankIcon weight="bold" size={18} aria-hidden="true" />
        {text.chooseDay}
      </Button>
      <Dialog open={open} onClose={close} title={text.chooseDayTitle} narrow>
        <CalendarPanel
          value=""
          initial={initial}
          min={min}
          max={max}
          startWithYear={false}
          marked={marked}
          onPick={(iso) => {
            onChoose(iso);
            close();
          }}
        />
      </Dialog>
    </>
  );
};

export { DayChooser };
