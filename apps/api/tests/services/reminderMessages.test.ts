import { describe, expect, it } from 'vitest';
import { digestMessage, leadMessage, patientReminderMessage, taskMessage } from '../../src/services/reminderMessages';

const appointment = {
  startAt: new Date('2026-12-10T16:00:00.000Z'),
  allDay: false,
  patientName: 'Ana López',
  labelName: 'Seguimiento',
  // Extra fields an event could carry: none may reach a message.
  title: 'SECRETO',
  notes: 'SECRETO',
};
const task = { startAt: new Date('2026-12-10T06:00:00.000Z'), allDay: true, patientName: null, labelName: 'Pendiente' };
const LINE = '10:00 · Ana López · Seguimiento';

describe('reminder messages', () => {
  it('carry only the time, the patient name and the label', () => {
    const messages = [
      digestMessage([appointment]),
      leadMessage(appointment),
      taskMessage(appointment),
      patientReminderMessage(appointment, 'day_before'),
      patientReminderMessage(appointment, 'two_hours'),
    ];
    for (const message of messages) {
      expect(message).toContain(LINE);
      expect(message).not.toContain('SECRETO');
    }
  });

  it('lists the day in the order received, with all-day tasks and no patient', () => {
    expect(digestMessage([task, appointment])).toBe(`Tu agenda de hoy:\nTodo el día · Pendiente\n${LINE}`);
  });

  it('says so when the day is empty', () => {
    expect(digestMessage([])).toBe('Hoy no tienes citas ni pendientes.');
  });

  it('does not promise a duration in the short notice, which can go out up to an hour late', () => {
    expect(patientReminderMessage(appointment, 'two_hours')).toBe(`Su cita es pronto. Envíale el recordatorio:\n${LINE}`);
  });

  it('keeps a very full day within the Telegram limit and says how many are left out', () => {
    const message = digestMessage(Array.from({ length: 200 }, () => appointment));
    const lines = message.split('\n');
    const listed = lines.filter((entry) => entry === LINE).length;
    expect(message.length).toBeLessThanOrEqual(4096);
    expect(listed).toBeGreaterThan(100);
    expect(lines.at(-1)).toBe(`y ${200 - listed} más`);
  });

  it('writes the local time near midnight UTC', () => {
    expect(leadMessage({ ...appointment, startAt: new Date('2026-12-11T05:45:00.000Z') })).toContain('23:45 · Ana López');
  });
});
