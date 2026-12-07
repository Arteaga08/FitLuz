import { formatLocalDay, formatLocalTime } from './localDateTime';

type TemplateValues = { nombre: string; fecha: string; hora: string; consultorio: string };
type WhatsappLinkInput = {
  phone: string;
  template: string;
  patientFirstName: string;
  startAt: Date;
  clinicName: string;
};

const MARKER_PATTERN = /\{(nombre|fecha|hora|consultorio)\}/g;
const DEFAULT_TEMPLATE = 'Hola {nombre}, te recuerdo tu cita del {fecha} a las {hora}';

const renderTemplate = (template: string, values: TemplateValues): string =>
  template.replace(MARKER_PATTERN, (_marker, name: keyof TemplateValues) => values[name]);

// Opens HER WhatsApp with the message already written: free, no Meta API.
const buildWhatsappLink = ({ phone, template, patientFirstName, startAt, clinicName }: WhatsappLinkInput): string => {
  const fallback = `${DEFAULT_TEMPLATE}${clinicName ? ' en {consultorio}' : ''}.`;
  const text = renderTemplate(template.trim() || fallback, {
    nombre: patientFirstName,
    fecha: formatLocalDay(startAt),
    hora: formatLocalTime(startAt),
    consultorio: clinicName,
  });
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
};

export { buildWhatsappLink, renderTemplate };
