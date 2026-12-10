'use client';

import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { messages } from '@/lib/messages/es-MX';

const SIZE = 208;

// Drawn in the browser: the secret inside never goes to a third-party service.
// Black on white on purpose, which is what authenticator apps read best.
const QrCode = ({ value }: { value: string }) => {
  const [source, setSource] = useState('');

  useEffect(() => {
    let current = true;
    void QRCode.toDataURL(value, { margin: 2, width: SIZE * 2 }).then((url) => {
      if (current) setSource(url);
    });
    return () => {
      current = false;
    };
  }, [value]);

  if (!source) return <Skeleton className="size-52 self-center" />;
  return (
    // A data URL: there is nothing for next/image to optimize.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={source}
      alt={messages.auth.setup.qrAlt}
      width={SIZE}
      height={SIZE}
      className="self-center rounded-control"
    />
  );
};

export { QrCode };
