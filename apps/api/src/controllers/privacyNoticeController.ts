import type { PrivacyNoticeService } from '../services/privacyNoticeService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

const createPrivacyNoticeController = ({ privacyNoticeService }: { privacyNoticeService: PrivacyNoticeService }) => ({
  list: asyncHandler(async (_req, res) => {
    sendResponse(res, { message: 'Versiones cargadas.', data: await privacyNoticeService.list() });
  }),
  publish: asyncHandler(async (req, res) => {
    const { text } = req.body as { text: string };
    const data = await privacyNoticeService.publish(text, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Aviso de privacidad publicado.', data });
  }),
});

export { createPrivacyNoticeController };
