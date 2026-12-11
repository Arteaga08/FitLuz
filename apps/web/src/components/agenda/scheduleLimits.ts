import { addMonths } from '@/lib/dates/calendar';
import { zonedParts } from '@/lib/dates/zonedTime';

// Past days are read only, and the API takes at most two years ahead. Only for the browser: it reads the clock.
const scheduleLimits = () => {
  const today = zonedParts(new Date()).day;
  return { min: today, max: addMonths(today, 24) };
};

export { scheduleLimits };
