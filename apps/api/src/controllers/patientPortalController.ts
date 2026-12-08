import type { PortalInvitationService } from '../services/portalInvitationService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

const createPatientPortalController = ({ portalInvitationService }: { portalInvitationService: PortalInvitationService }) => ({
  status: asyncHandler(async (req, res) => {
    const data = await portalInvitationService.getStatus(String(req.params.id));
    sendResponse(res, { message: 'Acceso del paciente.', data });
  }),
  invite: asyncHandler(async (req, res) => {
    const data = await portalInvitationService.invite(String(req.params.id), getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Invitación creada.', data });
  }),
  revoke: asyncHandler(async (req, res) => {
    await portalInvitationService.revoke(String(req.params.id), getActor(req));
    sendResponse(res, { message: 'Acceso revocado.' });
  }),
});

export { createPatientPortalController };
