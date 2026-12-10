import type { PortalAccessDto } from '@app/shared';
import { formatDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';

type Tone = 'ok' | 'warn' | 'bad' | 'neutral';

type LibraryAccessView = {
  label: string;
  detail: string;
  tone: Tone;
  /** The one thing she can do from here. */
  action: 'invite' | 'revoke';
};

const OPEN = ['invited', 'active', 'locked'];

const libraryAccessView = (access: PortalAccessDto): LibraryAccessView => {
  const { status, detail, endReason } = messages.libraryTab;

  // The API closes an expired access lazily, so it can still read as invited or active.
  if (access.isExpired && OPEN.includes(access.status)) {
    return { label: status.expired, detail: detail.expired, tone: 'warn', action: 'invite' };
  }

  switch (access.status) {
    case 'invited': {
      const until = access.invitationExpiresAt;
      const text = until ? detail.invitedUntil(formatDayMonth(until)) : detail.invited;
      return { label: status.invited, detail: text, tone: 'neutral', action: 'revoke' };
    }
    case 'active': {
      const until = access.accessExpiresAt;
      const text = until ? detail.activeUntil(formatDayMonth(until)) : '';
      return { label: status.active, detail: text, tone: 'ok', action: 'revoke' };
    }
    case 'locked':
      return { label: status.locked, detail: detail.locked, tone: 'bad', action: 'revoke' };
    case 'revoked':
      return { label: status.revoked, detail: detail.revoked, tone: 'neutral', action: 'invite' };
    case 'ended': {
      const reason = access.endReason ? endReason[access.endReason] : detail.revoked;
      return { label: status.ended, detail: reason, tone: 'warn', action: 'invite' };
    }
    default:
      return { label: status.none, detail: detail.none, tone: 'neutral', action: 'invite' };
  }
};

export { libraryAccessView };
export type { LibraryAccessView, Tone };
