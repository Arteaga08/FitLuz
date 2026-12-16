'use client';

import type { ConsentLinkDto, PatientDetail } from '@app/shared';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { LinkShare } from '@/components/ui/LinkShare';
import { Skeleton } from '@/components/ui/Skeleton';
import { toErrorMessage } from '@/lib/api/client';
import { patientsApi } from '@/lib/api/patients';
import { useResource } from '@/lib/api/useResource';
import { formatDayMonth, formatInstant } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { ConsentChip } from '../ConsentChip';
import { LoadError } from '../LoadError';

const text = messages.consentTab;

const ConsentTab = ({ patient }: { patient: PatientDetail }) => {
  const history = useResource(patient.id, () => patientsApi.consents(patient.id));
  const [link, setLink] = useState<ConsentLinkDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  const generate = async () => {
    setBusy(true);
    setFailure('');
    try {
      setLink(await patientsApi.consentLink(patient.id));
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <ConsentChip status={patient.consentStatus} />
        {patient.consent && (
          <span className="text-[0.8125rem] text-muted">{text.version(patient.consent.noticeVersion)}</span>
        )}
      </div>
      <div className="flex flex-col items-start gap-2">
        <Button loading={busy} loadingText={text.generating} onClick={generate}>
          <PlusIcon weight="bold" size={18} aria-hidden="true" />
          {text.generate}
        </Button>
        {failure && <InlineError>{failure}</InlineError>}
      </div>
      {link && (
        <LinkShare
          key={link.url}
          url={link.url}
          phone={patient.phone}
          message={text.message(patient.firstName, link.url)}
          note={text.expires(formatDayMonth(link.expiresAt))}
        />
      )}
      <section>
        <h3 className="mb-2 text-lg font-semibold">{text.history}</h3>
        {history.error ? (
          <LoadError message={history.error} onRetry={history.retry} />
        ) : !history.data ? (
          <div aria-busy="true" aria-label={text.loading}>
            <Skeleton className="h-11" />
          </div>
        ) : history.data.length === 0 ? (
          <p className="text-muted">{text.noHistory}</p>
        ) : (
          <ul className="divide-y divide-border">
            {history.data.map((consent) => (
              <li key={consent.acceptedAt} className="flex flex-wrap justify-between gap-2 py-2.5">
                <span>{formatInstant(consent.acceptedAt)}</span>
                <span className="text-muted">{text.historyVersion(consent.noticeVersion)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export { ConsentTab };
