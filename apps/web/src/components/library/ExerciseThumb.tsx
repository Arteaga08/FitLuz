'use client';

import { BarbellIcon } from '@/components/icons/glyphs/BarbellIcon';
import { useState } from 'react';

type ExerciseThumbProps = { src: string | null; alt?: string; big?: boolean };

// An exercise without a photo, or with one that does not load, shows the same barbell. Never a broken image.
const ExerciseThumb = ({ src, alt = '', big = false }: ExerciseThumbProps) => {
  const [failed, setFailed] = useState<string | null>(null);

  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-control bg-brand-soft text-brand-strong ${big ? 'size-28' : 'size-14'}`}
    >
      {src && src !== failed ? (
        // Cloudinary already serves a light image, so next/image would add nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} onError={() => setFailed(src)} className="size-full object-cover" />
      ) : (
        <BarbellIcon weight="bold" size={big ? 44 : 26} aria-hidden="true" />
      )}
    </span>
  );
};

export { ExerciseThumb };
