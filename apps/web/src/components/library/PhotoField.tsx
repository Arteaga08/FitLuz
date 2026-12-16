'use client';

import { CameraIcon } from '@/components/icons/glyphs/CameraIcon';
import { useId } from 'react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { IMAGE_MAX_BYTES } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import { ExerciseThumb } from './ExerciseThumb';

type PhotoFieldProps = {
  url: string | null;
  error: string;
  disabled: boolean;
  onChoose: (file: File) => void;
  onRemove: () => void;
};

const text = messages.library.photo;
const accept = Object.keys(IMAGE_MAX_BYTES).join(',');

const PhotoField = ({ url, error, disabled, onChoose, onRemove }: PhotoFieldProps) => {
  const hintId = useId();

  return (
    <div className="flex items-start gap-4">
      <ExerciseThumb src={url} alt={text.preview} big />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        <div className="flex flex-wrap gap-2">
          {/* The input covers the button, invisible: the keyboard reaches it and a click opens the picker. */}
          <label
            className={buttonClasses(
              'secondary',
              `relative cursor-pointer focus-within:outline-[2.5px] focus-within:outline-offset-2 focus-within:outline-brand-strong ${disabled ? 'opacity-45' : 'hover:bg-raised'}`,
            )}
          >
            <CameraIcon weight="bold" size={18} aria-hidden="true" />
            {url ? text.change : text.choose}
            <input
              type="file"
              accept={accept}
              disabled={disabled}
              aria-describedby={hintId}
              className="absolute inset-0 cursor-pointer text-[0px] opacity-0 disabled:cursor-not-allowed"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onChoose(file);
                // So picking the same file again is noticed.
                event.target.value = '';
              }}
            />
          </label>
          {url && (
            <Button variant="ghost" disabled={disabled} onClick={onRemove}>
              {text.remove}
            </Button>
          )}
        </div>
        <p id={hintId} className="text-[0.8125rem] text-muted">
          {text.hint}
        </p>
        {error && <InlineError>{error}</InlineError>}
      </div>
    </div>
  );
};

export { PhotoField };
