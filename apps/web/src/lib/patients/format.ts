// Mexico City, Guadalajara and Monterrey have two-digit area codes; the rest of the country, three.
const TWO_DIGIT_AREAS = ['33', '55', '56', '81'];

const formatPhone = (phone: string): string => {
  const mexican = /^\+52(\d{10})$/.exec(phone)?.[1];
  if (!mexican) return phone;
  const area = TWO_DIGIT_AREAS.includes(mexican.slice(0, 2)) ? 2 : 3;
  const rest = mexican.slice(area);
  return `+52 ${mexican.slice(0, area)} ${rest.slice(0, -4)} ${rest.slice(-4)}`;
};

const formatMoney = (cents: number): string =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);

export { formatMoney, formatPhone };
