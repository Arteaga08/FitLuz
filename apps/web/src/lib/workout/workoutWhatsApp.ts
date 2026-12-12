import { formatCalendarWeekday } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';

const videoMessage = (exerciseName: string, isoDay: string): string =>
  messages.workout.video(exerciseName, formatCalendarWeekday(isoDay));

// No number: the API does not give the patient the phone of the owner, so WhatsApp asks whom to send it to.
const videoUrl = (exerciseName: string, isoDay: string): string =>
  `https://wa.me/?text=${encodeURIComponent(videoMessage(exerciseName, isoDay))}`;

export { videoMessage, videoUrl };
