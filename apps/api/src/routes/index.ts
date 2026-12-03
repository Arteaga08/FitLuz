import { Router } from 'express';

// Mount point for the business routers. Each milestone (B1 auth, B2 patients, ...)
// registers its router here; everything mounted here sits behind the full security chain.
const createApiRouter = (): Router => {
  const router = Router();
  return router;
};

export { createApiRouter };
