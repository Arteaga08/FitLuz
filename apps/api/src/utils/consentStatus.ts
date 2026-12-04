import type { ConsentStatus } from '@app/shared';

// Derived on read, so publishing a new notice never has to rewrite patients.
const deriveConsentStatus = (
  consent: { noticeVersion: number } | null | undefined,
  currentVersion: number | null,
): ConsentStatus => {
  if (!consent) return 'pending';
  if (currentVersion !== null && consent.noticeVersion < currentVersion) return 'renewal_required';
  return 'accepted';
};

export { deriveConsentStatus };
