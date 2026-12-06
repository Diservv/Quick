import { Router } from 'express';
import sessionRoutes from './session.routes.js';
import flowRoutes from './flow.routes.js';
import modulesRoutes from './modules.routes.js';
import leadRoutes from './lead.routes.js';
import { requireRole } from '../auth.js';

const router = Router();

router.use('/leads', leadRoutes);
router.use('/session', sessionRoutes);
router.use('/flows', requireRole('ADMIN', 'MANAGER'), flowRoutes);
router.use('/modules', modulesRoutes);

export default router;
