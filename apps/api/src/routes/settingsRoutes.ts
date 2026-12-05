import { Router } from 'express';
import type { RequestHandler } from 'express';
import { LOGO_IMAGE_TYPES } from '../config/library';
import { createSettingsController } from '../controllers/settingsController';
import { createImageUpload } from '../middlewares/imageUpload';
import { validate } from '../middlewares/validate';
import type { SettingsLogoService } from '../services/settingsLogoService';
import type { SettingsService } from '../services/settingsService';
import { settingsPatchSchema } from '../validators/settingsValidators';
import { noStore } from './noStore';

type SettingsRoutesDeps = {
  settingsService: SettingsService;
  settingsLogoService: SettingsLogoService;
  protect: RequestHandler;
  uploadLimiter: RequestHandler;
};

const createSettingsRouter = ({ settingsService, settingsLogoService, protect, uploadLimiter }: SettingsRoutesDeps): Router => {
  const router = Router();
  const controller = createSettingsController({ settingsService, settingsLogoService });
  const logoUpload = createImageUpload({ field: 'logo', types: LOGO_IMAGE_TYPES });
  router.use(protect, noStore);
  router.get('/', controller.get);
  // The logo routes go before PATCH /; the logo can only change through them (PATCH ignores it).
  router.put('/logo', uploadLimiter, ...logoUpload, controller.setLogo);
  router.delete('/logo', controller.removeLogo);
  router.patch('/', validate(settingsPatchSchema), controller.update);
  return router;
};

export { createSettingsRouter };
