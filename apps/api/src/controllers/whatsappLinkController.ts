import type { WhatsappLinkService } from '../services/whatsappLinkService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

const createWhatsappLinkController = ({ whatsappLinkService }: { whatsappLinkService: WhatsappLinkService }) => ({
  forEvent: asyncHandler(async (req, res) => {
    const data = await whatsappLinkService.forEvent(String(req.params.id), getActor(req));
    sendResponse(res, { message: 'Enlace de WhatsApp listo.', data });
  }),
});

export { createWhatsappLinkController };
