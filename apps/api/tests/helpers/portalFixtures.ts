import { Types } from 'mongoose';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { Patient } from '../../src/models/Patient';
import { PrivacyNotice } from '../../src/models/PrivacyNotice';
import { createPrivacyNoticeService } from '../../src/services/privacyNoticeService';
import { NOTICE_TEXT, TEST_ACTOR, buildPatientInput, createTestAudit } from './patientFixtures';

const PIN = '482915';
const DAY_MS = 24 * 60 * 60 * 1000;

const tokenFromUrl = (url: string): string => url.split('/').pop() ?? '';

// An active patient who accepted the current notice: the only kind that can be invited.
const seedPortalPatient = async (overrides: Record<string, unknown> = {}) => {
  if (!(await PrivacyNotice.exists({}))) {
    await createPrivacyNoticeService({ audit: createTestAudit() }).publish(NOTICE_TEXT, TEST_ACTOR);
  }
  return Patient.create(buildPatientInput({ consent: { noticeVersion: 1, acceptedAt: new Date() }, ...overrides }));
};

const seedAppointment = (patientId: string, startAt: Date, status = 'confirmed') =>
  CalendarEvent.create({
    kind: 'appointment',
    labelId: new Types.ObjectId(),
    patientId,
    content: 'v1:test',
    startAt,
    endAt: new Date(startAt.getTime() + 60 * 60 * 1000),
    status,
  });

export { DAY_MS, PIN, seedAppointment, seedPortalPatient, tokenFromUrl };
