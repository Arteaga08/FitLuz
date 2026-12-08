import type { WhatsappLinkDto } from '@app/shared';
import { Types } from 'mongoose';
import { CalendarEvent } from '../models/CalendarEvent';
import { AppError } from '../utils/AppError';
import type { Actor } from '../utils/requestActor';
import { buildWhatsappLink } from '../utils/whatsappLink';
import type { AuditService } from './auditService';
import { NOTICE_EVENT_FIELDS, getReminderSettings, loadNotice } from './reminderData';

const NOT_FOUND_MESSAGE = 'No encontramos ese evento.';
const TASK_MESSAGE = 'Las tareas no llevan recordatorio de WhatsApp.';
const NO_PATIENT_MESSAGE = 'Esta cita no tiene un paciente al que escribirle.';

const createWhatsappLinkService = ({ audit }: { audit: Pick<AuditService, 'record'> }) => {
  const forEvent = async (id: string, actor: Actor): Promise<WhatsappLinkDto> => {
    const event = Types.ObjectId.isValid(id) ? await CalendarEvent.findById(id).select(NOTICE_EVENT_FIELDS).lean() : null;
    if (!event) throw new AppError(NOT_FOUND_MESSAGE, 404);
    if (event.kind === 'task') throw new AppError(TASK_MESSAGE, 409);
    const notice = await loadNotice(event);
    // No notice means the patient of the appointment no longer exists.
    if (!notice) throw new AppError(NOT_FOUND_MESSAGE, 404);
    if (!notice.patient) throw new AppError(NO_PATIENT_MESSAGE, 409);
    const { waMessageTemplate, clinicName } = await getReminderSettings();
    const url = buildWhatsappLink({
      phone: notice.patient.phone,
      template: waMessageTemplate,
      patientFirstName: notice.patient.firstName,
      startAt: event.startAt,
      clinicName,
    });
    await audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: 'calendar_event.whatsapp_link_generated',
      module: 'calendar',
      targetId: id,
      ip: actor.ip,
      after: { patientId: event.patientId?.toString() },
    });
    return { url };
  };

  return { forEvent };
};

type WhatsappLinkService = ReturnType<typeof createWhatsappLinkService>;

export { createWhatsappLinkService };
export type { WhatsappLinkService };
