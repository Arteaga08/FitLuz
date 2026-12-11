'use client';

import type { PatientDetail, PlanSummary } from '@app/shared';
import { useRef, useState } from 'react';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { plansApi } from '@/lib/api/plans';
import { saveFile } from '@/lib/files/saveFile';
import { shareFile } from '@/lib/files/shareFile';
import { messages } from '@/lib/messages/es-MX';
import { whatsappUrl } from '@/lib/patients/whatsapp';

const text = messages.plans;
const fileName = (plan: PlanSummary) => `plan-${plan.startDate}.pdf`;

/** The PDF of a plan: download it, or send it to the patient. */
const usePlanFile = (plan: PlanSummary, patient: PatientDetail) => {
  const [busy, setBusy] = useState<'pdf' | 'share' | null>(null);
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  // Kept only for the second tap that some phones ask for.
  const ready = useRef<Blob | null>(null);
  const notify = useToast();

  const run = async (kind: 'pdf' | 'share', action: () => Promise<void>) => {
    if (busy) return;
    setBusy(kind);
    setFailure('');
    setNotice('');
    try {
      await action();
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const download = () => run('pdf', async () => saveFile(await plansApi.pdf(plan.id), fileName(plan)));

  const share = () =>
    run('share', async () => {
      const chatUrl = patient.phone ? whatsappUrl(patient.phone, text.shareMessage(patient.firstName)) : null;
      const kept = ready.current;
      ready.current = null;
      const outcome = await shareFile({
        name: fileName(plan),
        chatUrl,
        load: async () => {
          const blob = kept ?? (await plansApi.pdf(plan.id));
          ready.current = blob;
          return blob;
        },
      });
      if (outcome === 'tapAgain') return setNotice(text.tapAgain);
      // Not kept after that: the plan may be edited before the next time.
      ready.current = null;
      if (outcome === 'chatOpened') notify(text.attach);
      if (outcome === 'downloaded') notify(text.downloaded);
    });

  /** The plan is about to change: a kept PDF would be an old one. */
  const forget = () => {
    ready.current = null;
    setNotice('');
  };

  return { busy, failure, notice, download, share, forget };
};

export { usePlanFile };
