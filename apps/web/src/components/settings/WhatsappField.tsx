import { LockSimpleIcon } from '@/components/icons/glyphs/LockSimpleIcon';
import { TextArea } from '@/components/ui/TextArea';
import { messages } from '@/lib/messages/es-MX';

const text = messages.settings.whatsapp;

type WhatsappFieldProps = { value: string; error: string | undefined; onChange: (value: string) => void };

// The greeting with the patient's name is fixed: only what comes after it is hers to write.
const WhatsappField = ({ value, error, onChange }: WhatsappFieldProps) => (
  <div className="flex flex-col gap-1.5">
    <span className="text-[0.8125rem] font-semibold">{text.label}</span>
    <p className="flex flex-wrap items-center gap-1.5">
      Hola
      <span className="inline-flex items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-semibold">
        <LockSimpleIcon weight="bold" size={14} aria-hidden="true" />
        {text.patientName}
      </span>
      ,
    </p>
    <TextArea label={text.rest} rows={2} value={value} placeholder={text.placeholder} error={error} onChange={(event) => onChange(event.target.value)} />
    <p className="text-[0.8125rem] text-muted">{text.hint}</p>
  </div>
);

export { WhatsappField };
