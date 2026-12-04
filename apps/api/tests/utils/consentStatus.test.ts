import { describe, expect, it } from 'vitest';
import { deriveConsentStatus } from '../../src/utils/consentStatus';

describe('deriveConsentStatus', () => {
  it('is pending when the patient never accepted', () => {
    expect(deriveConsentStatus(undefined, 1)).toBe('pending');
    expect(deriveConsentStatus(null, null)).toBe('pending');
  });

  it('is accepted when the accepted version is the current one', () => {
    expect(deriveConsentStatus({ noticeVersion: 2 }, 2)).toBe('accepted');
  });

  it('requires renewal when a newer notice was published', () => {
    expect(deriveConsentStatus({ noticeVersion: 1 }, 2)).toBe('renewal_required');
  });

  it('stays accepted when no notice is published anymore (nothing newer to accept)', () => {
    expect(deriveConsentStatus({ noticeVersion: 1 }, null)).toBe('accepted');
  });
});
