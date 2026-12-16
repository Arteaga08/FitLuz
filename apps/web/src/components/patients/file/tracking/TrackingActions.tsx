'use client';

import { DownloadSimpleIcon } from '@/components/icons/glyphs/DownloadSimpleIcon';
import { FilePdfIcon } from '@/components/icons/glyphs/FilePdfIcon';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { toErrorMessage } from '@/lib/api/client';
import { measurementsApi } from '@/lib/api/measurements';
import { toIso } from '@/lib/dates/calendar';
import { saveFile } from '@/lib/files/saveFile';
import { messages } from '@/lib/messages/es-MX';

type TrackingActionsProps = { patientId: string; hasRecords: boolean; onNew: () => void };

const text = messages.tracking;
const exports = [
  { kind: 'csv', label: text.csv, Icon: DownloadSimpleIcon },
  { kind: 'pdf', label: text.pdf, Icon: FilePdfIcon },
] as const;

type Kind = (typeof exports)[number]['kind'];

const TrackingActions = ({ patientId, hasRecords, onNew }: TrackingActionsProps) => {
  const [busy, setBusy] = useState<Kind | null>(null);
  const [failure, setFailure] = useState('');

  const download = async (kind: Kind) => {
    setBusy(kind);
    setFailure('');
    try {
      saveFile(await measurementsApi[kind](patientId), `seguimiento-${toIso(new Date())}.${kind}`);
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex w-full flex-wrap items-center gap-2">
        <Button onClick={onNew}>
          <PlusIcon weight="bold" size={18} aria-hidden="true" />
          {text.new}
        </Button>
        {/* Tighter on a phone, so the three share one line. */}
        <div className="ml-auto flex gap-2 max-sm:[&>button]:px-3">
          {exports.map(({ kind, label, Icon }) => (
            <Button
              key={kind}
              variant="secondary"
              disabled={!hasRecords || busy !== null}
              loading={busy === kind}
              onClick={() => download(kind)}
            >
              {/* On a phone the three buttons share one line only without these icons. */}
              {busy !== kind && <Icon weight="bold" size={18} aria-hidden="true" className="max-sm:hidden" />}
              {label}
            </Button>
          ))}
        </div>
      </div>
      {failure && <InlineError>{failure}</InlineError>}
    </div>
  );
};

export { TrackingActions };
