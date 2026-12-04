import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createPrivacyNoticeController } from '../controllers/privacyNoticeController';
import { validate } from '../middlewares/validate';
import type { PrivacyNoticeService } from '../services/privacyNoticeService';
import { publishNoticeSchema } from '../validators/consentValidators';
import { noStore } from './noStore';

type Deps = { privacyNoticeService: PrivacyNoticeService; protect: RequestHandler };

const createPrivacyNoticeRouter = ({ privacyNoticeService, protect }: Deps): Router => {
  const router = Router();
  const controller = createPrivacyNoticeController({ privacyNoticeService });
  router.use(protect, noStore);
  router.get('/', controller.list);
  router.post('/', validate(publishNoticeSchema), controller.publish);
  return router;
};

export { createPrivacyNoticeRouter };
