'use client';

import { FilePdfIcon } from '@/components/icons/glyphs/FilePdfIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { toErrorMessage } from '@/lib/api/client';
import { patientsApi } from '@/lib/api/patients';
import { toIso } from '@/lib/dates/calendar';
import { saveFile } from '@/lib/files/saveFile';
import { messages } from '@/lib/messages/es-MX';

const PatientPdfButton = ({ patientId }: { patientId: string }) => {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  const download = async () => {
    setBusy(true);
    setFailure('');
    try {
      saveFile(await patientsApi.recordPdf(patientId), `expediente-${toIso(new Date())}.pdf`);
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ml-auto flex flex-col items-end gap-2">
      <Button variant="secondary" loading={busy} loadingText={messages.file.preparingPdf} onClick={download}>
        <FilePdfIcon weight="bold" size={18} aria-hidden="true" />
        {messages.file.pdf}
      </Button>
      {failure && <InlineError>{failure}</InlineError>}
    </div>
  );
};

export { PatientPdfButton };
