import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { Settings } from '../../src/models/Settings';
import { createTestLabel } from '../helpers/calendarFixtures';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { createReminderServicesForTest, createTestAppointmentAt } from '../helpers/reminderFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('whatsapp_link_service_test');

const START = new Date('2026-12-10T16:00:00.000Z');
const service = () => createReminderServicesForTest().whatsappLinkService;

describe('whatsappLinkService.forEvent', () => {
  it('uses the template and clinic of Settings and audits only ids', async () => {
    await Settings.create({ clinicName: 'Consultorio Luz', waMessageTemplate: '{nombre} {hora} {consultorio}' });
    const patient = await createTestPatient({ firstName: 'Ana' });
    const event = await createTestAppointmentAt(patient.id, START);
    const { url } = await service().forEvent(event.id, TEST_ACTOR);
    expect(url).toBe(`https://wa.me/525512345678?text=${encodeURIComponent('Ana 10:00 Consultorio Luz')}`);
    const log = await AuditLog.findOne({ action: 'calendar_event.whatsapp_link_generated' }).lean();
    expect(log).toMatchObject({ module: 'calendar', targetId: event.id, after: { patientId: patient.id } });
    expect(JSON.stringify(log)).not.toMatch(/Ana|525512345678|wa\.me/);
  });

  it.each(['nope', new Types.ObjectId().toString()])('answers 404 for the id %s', async (id) => {
    await expect(service().forEvent(id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('answers 409 for a task and 404 for an appointment whose patient is gone', async () => {
    const label = await createTestLabel();
    const task = await CalendarEvent.create({ kind: 'task', labelId: label._id, status: 'open', startAt: START, content: 'v1:a:b:c' });
    await expect(service().forEvent(task.id, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Las tareas no llevan recordatorio de WhatsApp.',
    });
    const orphan = await createTestAppointmentAt(new Types.ObjectId().toString(), START);
    await expect(service().forEvent(orphan.id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});
