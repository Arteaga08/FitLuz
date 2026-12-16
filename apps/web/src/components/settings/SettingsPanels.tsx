'use client';

import type { SettingsDto } from '@app/shared';
import { CaretRightIcon } from '@/components/icons/glyphs/CaretRightIcon';
import { messages } from '@/lib/messages/es-MX';
import { LabelsPanel } from './LabelsPanel';
import { NoticePanel } from './NoticePanel';
import { PanelDialog } from './PanelDialog';
import { TelegramPanel } from './TelegramPanel';

const text = messages.settings.panels;

type PanelId = 'labels' | 'telegram' | 'notice';

const PANELS: PanelId[] = ['labels', 'telegram', 'notice'];

// Three rows under the form. Their panels live outside it: a form inside a form would send the outer one.
const PanelRows = ({ onOpen }: { onOpen: (id: PanelId) => void }) => (
  <div className="flex flex-col gap-2">
    {PANELS.map((id) => (
      <button
        key={id}
        type="button"
        onClick={() => onOpen(id)}
        className="flex min-h-14 items-center gap-3 rounded-control border border-border px-3.5 py-2 text-left hover:bg-raised"
      >
        <span className="flex-1">
          <span className="block font-semibold">{text[id].title}</span>
          <span className="block text-[0.8125rem] text-muted">{text[id].hint}</span>
        </span>
        <CaretRightIcon weight="bold" size={18} aria-hidden="true" className="text-muted" />
      </button>
    ))}
  </div>
);

type PanelsProps = { open: PanelId | null; settings: SettingsDto; onSaved: (settings: SettingsDto) => void; onClose: () => void };

const SettingsPanels = ({ open, settings, onSaved, onClose }: PanelsProps) => (
  <>
    <PanelDialog open={open === 'labels'} title={text.labels.title} onClose={onClose}>
      <LabelsPanel />
    </PanelDialog>
    <PanelDialog open={open === 'telegram'} title={text.telegram.title} onClose={onClose}>
      <TelegramPanel settings={settings} onSaved={onSaved} onClose={onClose} />
    </PanelDialog>
    <PanelDialog open={open === 'notice'} title={text.notice.title} onClose={onClose}>
      <NoticePanel />
    </PanelDialog>
  </>
);

export { PanelRows, SettingsPanels };
export type { PanelId };
