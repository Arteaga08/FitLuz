'use client';

import type { PatientDetail, PortalInvitationDto } from '@app/shared';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { InlineError } from '@/components/ui/InlineError';
import { LinkShare } from '@/components/ui/LinkShare';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { patientsApi } from '@/lib/api/patients';
import { useResource } from '@/lib/api/useResource';
import { formatDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { libraryAccessView } from '@/lib/patients/libraryAccess';
import { LoadError } from '../LoadError';
import { FileLog } from './log/FileLog';

const text = messages.libraryTab;

const LibraryTab = ({ patient }: { patient: PatientDetail }) => {
  const notify = useToast();
  // Deactivating a patient ends the access, so the status is part of what was loaded.
  const access = useResource(patient.id, () => patientsApi.access(patient.id), patient.status);
  const [invitation, setInvitation] = useState<PortalInvitationDto | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  if (access.error) return <LoadError message={access.error} onRetry={access.retry} />;
  if (!access.data) {
    return (
      <div aria-busy="true" aria-label={text.loading}>
        <Skeleton className="h-24" />
      </div>
    );
  }

  const view = libraryAccessView(access.data);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setFailure('');
    try {
      await task();
      access.setData(await patientsApi.access(patient.id));
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const invite = () => run(async () => setInvitation(await patientsApi.invite(patient.id)));
  const revoke = () =>
    run(async () => {
      await patientsApi.revoke(patient.id);
      setInvitation(null);
      setAsking(false);
      notify(text.confirm.done);
    });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Chip tone={view.tone}>{view.label}</Chip>
          <span className="text-[0.8125rem] text-muted">{view.detail}</span>
        </div>
        <div className="flex flex-col items-start gap-2">
          {view.action === 'invite' ? (
            <Button loading={busy} loadingText={text.inviting} onClick={invite}>
              <PlusIcon weight="bold" size={18} aria-hidden="true" />
              {text.invite}
            </Button>
          ) : (
            <Button
              variant="danger"
              onClick={() => {
                setFailure('');
                setAsking(true);
              }}
            >
              {text.revoke}
            </Button>
          )}
          {failure && !asking && <InlineError>{failure}</InlineError>}
        </div>
        {invitation && (
          <LinkShare
            key={invitation.url}
            url={invitation.url}
            phone={patient.phone}
            message={text.message(patient.firstName, invitation.url)}
            note={text.expires(formatDayMonth(invitation.expiresAt))}
          />
        )}
        <ConfirmDialog
          open={asking}
          title={text.confirm.title}
          text={text.confirm.text}
          confirm={text.confirm.confirm}
          busyText={text.confirm.busy}
          busy={busy}
          error={failure}
          variant="danger"
          onConfirm={revoke}
          onClose={() => setAsking(false)}
        />
      </div>
      <FileLog patientId={patient.id} />
    </div>
  );
};

export { LibraryTab };
