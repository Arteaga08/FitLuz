import type { ConsentService } from '../services/consentService';
import { USER_AGENT_MAX_LENGTH } from '../config/patients';
import { asyncHandler } from '../utils/asyncHandler';
import { sendResponse } from '../utils/sendResponse';

const createPublicConsentController = ({ consentService }: { consentService: ConsentService }) => ({
  notice: asyncHandler(async (_req, res) => {
    sendResponse(res, { message: 'Aviso de privacidad.', data: await consentService.getPublicNotice() });
  }),
  preview: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Enlace válido.', data: await consentService.preview(String(req.params.token)) });
  }),
  accept: asyncHandler(async (req, res) => {
    const { noticeVersion } = req.body as { noticeVersion: number };
    await consentService.accept(String(req.params.token), {
      noticeVersion,
      ip: req.ip,
      userAgent: req.get('user-agent')?.slice(0, USER_AGENT_MAX_LENGTH),
    });
    sendResponse(res, { message: 'Gracias, registramos tu consentimiento.' });
  }),
});

export { createPublicConsentController };
