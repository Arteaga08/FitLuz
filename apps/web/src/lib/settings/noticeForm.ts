import { messages } from '@/lib/messages/es-MX';

const NOTICE_MIN = 50;
const NOTICE_MAX = 50_000;

const text = messages.settings.notice;

/** What is wrong with the text, in her words; undefined when it can be published. */
const noticeProblem = (notice: string): string | undefined => {
  const length = notice.trim().length;
  if (length < NOTICE_MIN) return text.tooShort;
  return length > NOTICE_MAX ? text.tooLong : undefined;
};

export { NOTICE_MAX, NOTICE_MIN, noticeProblem };
