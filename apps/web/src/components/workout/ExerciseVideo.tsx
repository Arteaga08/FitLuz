'use client';

import type { WorkoutVideoDto } from '@app/shared';
import { ArrowClockwiseIcon } from '@/components/icons/glyphs/ArrowClockwiseIcon';
import { ArrowsClockwiseIcon } from '@/components/icons/glyphs/ArrowsClockwiseIcon';
import { PlayIcon } from '@/components/icons/glyphs/PlayIcon';
import { TrashIcon } from '@/components/icons/glyphs/TrashIcon';
import { VideoCameraIcon } from '@/components/icons/glyphs/VideoCameraIcon';
import { WhatsappLogoIcon } from '@/components/icons/glyphs/WhatsappLogoIcon';
import { useState } from 'react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { InlineError } from '@/components/ui/InlineError';
import { toErrorMessage } from '@/lib/api/client';
import { formatDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { isAvailable, offersWhatsApp, type UploadState } from '@/lib/workout/exerciseVideo';

const text = messages.workout.videos;

type ExerciseVideoProps = {
  /** The video this exercise has, if any. */
  video: WorkoutVideoDto | null;
  upload: UploadState;
  /** The WhatsApp message for the nutritionist: the way out when the upload does not work. */
  whatsappHref: string;
  onRecord: () => void;
  onCancel: () => void;
  onRetry: () => void;
  onPlay: (videoId: string) => void;
  onRemove: (videoId: string) => Promise<void>;
};

const Progress = ({ label, percent }: { label: string; percent: number | null }) => (
  <div className="flex flex-col gap-2">
    <p className="font-semibold">{label}</p>
    <div role="progressbar" aria-label={text.progressAria} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined} className="h-2.5 overflow-hidden rounded-full bg-raised">
      <span className="block h-full rounded-full bg-brand transition-[width] duration-200" style={{ width: `${percent ?? 0}%` }} />
    </div>
  </div>
);

// The video of one exercise in Hoy: record it, watch it as it goes up, and then see, replace or delete it.
const ExerciseVideo = ({ video, upload, whatsappHref, onRecord, onCancel, onRetry, onPlay, onRemove }: ExerciseVideoProps) => {
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const closeDelete = () => {
    setDeleting(false);
    setDeleteError('');
  };
  const confirmDelete = async () => {
    if (!video) return;
    setBusy(true);
    setDeleteError('');
    try {
      await onRemove(video.id);
      setDeleting(false);
    } catch (error) {
      setDeleteError(toErrorMessage(error) === messages.errors.generic ? text.deleteError : toErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (upload.phase === 'preparing') return <Progress label={text.preparing} percent={null} />;
  if (upload.phase === 'uploading' || upload.phase === 'confirming') {
    return (
      <div className="flex flex-col gap-2">
        <Progress label={upload.phase === 'uploading' ? text.uploading(upload.percent) : text.confirming} percent={upload.phase === 'uploading' ? upload.percent : 100} />
        {upload.phase === 'uploading' && (
          <div>
            <Button variant="secondary" onClick={onCancel}>
              {text.cancel}
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (upload.phase === 'failed') {
    return (
      <div className="flex flex-col gap-2">
        <InlineError>{upload.message}</InlineError>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onRetry}>
            <ArrowClockwiseIcon weight="bold" size={18} aria-hidden="true" />
            {text.retry}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            {text.cancel}
          </Button>
          {offersWhatsApp(upload) && (
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary')}>
              <WhatsappLogoIcon weight="bold" size={18} aria-hidden="true" />
              {text.whatsapp}
            </a>
          )}
        </div>
        {offersWhatsApp(upload) && <p className="text-[0.8125rem] text-muted">{text.whatsappHint}</p>}
      </div>
    );
  }

  if (video && isAvailable(video)) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-3 rounded-control bg-raised p-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong">
            <VideoCameraIcon weight="bold" size={22} aria-hidden="true" />
          </span>
          <p className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="font-semibold">{text.saved}</span>
            {video.expiresAt && <span className="text-[0.8125rem] text-muted">{text.expiresOn(formatDayMonth(video.expiresAt))}</span>}
          </p>
          <Button onClick={() => onPlay(video.id)}>
            <PlayIcon weight="bold" size={18} aria-hidden="true" />
            {text.view}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onRecord}>
            <ArrowsClockwiseIcon weight="bold" size={18} aria-hidden="true" />
            {text.replace}
          </Button>
          <Button variant="danger" onClick={() => setDeleting(true)}>
            <TrashIcon weight="bold" size={18} aria-hidden="true" />
            {text.remove}
          </Button>
        </div>
        <ConfirmDialog
          open={deleting}
          title={text.deleteTitle}
          text={text.deleteText}
          confirm={text.deleteConfirm}
          dismiss={text.keep}
          busyText={text.deleteBusy}
          busy={busy}
          error={deleteError}
          variant="danger"
          onConfirm={() => void confirmDelete()}
          onClose={closeDelete}
        />
      </div>
    );
  }

  return (
    <div>
      <Button variant="secondary" onClick={onRecord} className="h-14! w-full text-base!">
        <VideoCameraIcon weight="bold" size={24} aria-hidden="true" />
        {text.record}
      </Button>
    </div>
  );
};

export { ExerciseVideo };
