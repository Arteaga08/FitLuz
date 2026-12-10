const dayFormat = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
const monthFormat = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' });

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const formatDayTitle = (date: Date) => capitalize(dayFormat.format(date).replace(',', ''));

const formatMonthTitle = (date: Date) => capitalize(monthFormat.format(date));

export { formatDayTitle, formatMonthTitle };
