import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createPatientPortalController } from '../controllers/patientPortalController';
import { objectIdParam } from '../middlewares/objectIdParam';
import type { PortalInvitationService } from '../services/portalInvitationService';
import { noStore } from './noStore';

type PatientPortalRoutesDeps = { portalInvitationService: PortalInvitationService; protect: RequestHandler };

// Her side, mounted at /patients/:id/portal-access.
const createPatientPortalRouter = ({ portalInvitationService, protect }: PatientPortalRoutesDeps): Router => {
  const router = Router({ mergeParams: true });
  const controller = createPatientPortalController({ portalInvitationService });
  router.use(protect, noStore, objectIdParam('id'));
  router.get('/', controller.status);
  router.post('/invitation', controller.invite);
  router.delete('/', controller.revoke);
  return router;
};

export { createPatientPortalRouter };
