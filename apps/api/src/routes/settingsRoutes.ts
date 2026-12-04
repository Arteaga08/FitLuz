import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createSettingsController } from '../controllers/settingsController';
import { validate } from '../middlewares/validate';
import type { SettingsService } from '../services/settingsService';
import { settingsPatchSchema } from '../validators/settingsValidators';
import { noStore } from './noStore';

const createSettingsRouter = ({ settingsService, protect }: { settingsService: SettingsService; protect: RequestHandler }): Router => {
  const router = Router();
  const controller = createSettingsController({ settingsService });
  router.use(protect, noStore);
  router.get('/', controller.get);
  router.patch('/', validate(settingsPatchSchema), controller.update);
  return router;
};

export { createSettingsRouter };
