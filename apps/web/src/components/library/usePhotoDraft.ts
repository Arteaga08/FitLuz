'use client';

import { useEffect, useRef, useState } from 'react';
import { checkImageFile } from '@/lib/library/imageFile';

type Chosen = { file: File; url: string };

// What she did to the photo in this dialog. Nothing is sent until the exercise is saved.
const usePhotoDraft = (savedUrl: string | null) => {
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState('');
  const preview = useRef<string | null>(null);

  const replacePreview = (url: string | null) => {
    if (preview.current) URL.revokeObjectURL(preview.current);
    preview.current = url;
  };

  useEffect(
    () => () => {
      if (preview.current) URL.revokeObjectURL(preview.current);
    },
    [],
  );

  return {
    file: chosen?.file ?? null,
    /** What the dialog shows right now. */
    url: chosen?.url ?? (removed ? null : savedUrl),
    removing: removed && !chosen && Boolean(savedUrl),
    error,
    setError,
    choose: (file: File) => {
      const problem = checkImageFile(file);
      setError(problem ?? '');
      if (problem) return;
      const url = URL.createObjectURL(file);
      replacePreview(url);
      setChosen({ file, url });
    },
    remove: () => {
      replacePreview(null);
      setChosen(null);
      setRemoved(true);
      setError('');
    },
  };
};

export { usePhotoDraft };
