import { CODE_LENGTH } from '@/components/ui/CodeField';
import { messages } from '@/lib/messages/es-MX';

const { missing, incomplete } = messages.patient.access;

// Empty when the PIN can be sent. Which PINs are too easy to guess is decided by the API.
const pinError = (pin: string): string => {
  if (!pin) return missing;
  return pin.length < CODE_LENGTH ? incomplete : '';
};

export { pinError };
