'use client';

import { useState } from 'react';
import { calendarApi } from '@/lib/api/calendar';
import { toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';

const useWhatsappReminder = (eventId: string) => {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');

  const open = async () => {
    setError('');
    // Straight from the click: after waiting for the API the browser would block the new window.
    const tab = window.open('', '_blank');
    if (!tab) return setError(messages.agenda.appointment.blocked);
    tab.opener = null;
    setOpening(true);
    try {
      tab.location.replace((await calendarApi.whatsappLink(eventId)).url);
    } catch (failure) {
      tab.close();
      setError(toErrorMessage(failure));
    } finally {
      setOpening(false);
    }
  };

  return { open, opening, error };
};

export { useWhatsappReminder };
