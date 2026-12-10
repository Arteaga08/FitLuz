import type { PublicNoticeView } from '@app/shared';
import { formatPublishedDay } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';

// The text is exactly what was published, shown as plain text with its line breaks.
const NoticeText = ({ clinicName, notice }: PublicNoticeView) => (
  <article>
    <h1 className="font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">
      {messages.publicPages.noticeTitle}
    </h1>
    {clinicName && <p className="mt-1 font-semibold">{clinicName}</p>}
    <p className="text-[0.8125rem] text-muted">
      {messages.publicPages.version(notice.version, formatPublishedDay(notice.publishedAt))}
    </p>
    <div className="mt-4 rounded-panel bg-surface p-5 break-words whitespace-pre-line">{notice.text}</div>
  </article>
);

export { NoticeText };
