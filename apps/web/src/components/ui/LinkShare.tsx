'use client';

import { CopyIcon } from '@/components/icons/glyphs/CopyIcon';
import { WhatsappLogoIcon } from '@/components/icons/glyphs/WhatsappLogoIcon';
import { useId, useState } from 'react';
import { messages } from '@/lib/messages/es-MX';
import { whatsappUrl } from '@/lib/patients/whatsapp';
import { Button, buttonClasses } from './Button';
import { fieldBox, fieldLabel } from './fieldClasses';
import { InlineError } from './InlineError';

type LinkShareProps = { url: string; phone: string; message: string; note: string };

const LinkShare = ({ url, phone, message, note }: LinkShareProps) => {
  const id = useId();
  const [result, setResult] = useState<'' | 'copied' | 'failed'>('');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setResult('copied');
    } catch {
      setResult('failed');
    }
  };

  return (
    <div className="flex animate-enter flex-col gap-2 rounded-panel bg-raised p-4">
      <label htmlFor={id} className={fieldLabel}>
        {messages.ui.link}
      </label>
      <input id={id} readOnly value={url} onFocus={(event) => event.target.select()} className={`${fieldBox} h-11`} />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={copy}>
          <CopyIcon weight="bold" size={18} aria-hidden="true" />
          {messages.ui.copy}
        </Button>
        <a href={whatsappUrl(phone, message)} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary')}>
          <WhatsappLogoIcon weight="bold" size={18} aria-hidden="true" />
          {messages.ui.sendWhatsapp}
        </a>
      </div>
      <p role="status" className="text-[0.8125rem] font-semibold text-success empty:hidden">
        {result === 'copied' ? messages.ui.copied : ''}
      </p>
      {result === 'failed' && <InlineError>{messages.ui.copyError}</InlineError>}
      <p className="text-[0.8125rem] text-muted">{note}</p>
    </div>
  );
};

export { LinkShare };
