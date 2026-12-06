import { Router } from 'express';
import { prisma } from '../database/index.js';
import { requireRole } from '../auth.js';
import * as leadController from '../controllers/lead.controller.js';

const router = Router();

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const requireSection = asyncRoute(async (req, res, next) => {
  if (!req.user.organizationId) {
    return res.status(403).json({ error: 'A company and section must be assigned to this account' });
  }

  const requestedSectionId = req.headers['x-section-id'];
  let section;
  if (req.user.role === 'ADMIN' || req.user.role === 'MANAGER') {
    section = requestedSectionId
      ? await prisma.section.findFirst({
        where: { id: String(requestedSectionId), organizationId: req.user.organizationId }
      })
      : await prisma.section.findFirst({
        where: { organizationId: req.user.organizationId },
        orderBy: { createdAt: 'asc' }
      });
  } else if (requestedSectionId) {
    section = req.user.sections.some((item) => item.id === String(requestedSectionId))
      ? await prisma.section.findFirst({
        where: { id: String(requestedSectionId), organizationId: req.user.organizationId }
      })
      : null;
  } else {
    section = req.user.sections.length === 1
      ? await prisma.section.findFirst({
        where: { id: req.user.sections[0].id, organizationId: req.user.organizationId }
      })
      : null;
  }

  if (!section) return res.status(403).json({ error: 'Select a section you are authorized to access' });
  req.sectionId = section.id;
  next();
});

router.use(requireSection);
router.get('/', asyncRoute(leadController.listLeads));
router.get('/assignees', requireRole('ADMIN', 'MANAGER'), asyncRoute(leadController.listLeadAssignees));
router.post('/', requireRole('ADMIN', 'MANAGER', 'SALES'), asyncRoute(leadController.createLead));
router.patch('/:id', requireRole('ADMIN', 'MANAGER', 'SALES'), asyncRoute(leadController.updateLead));
router.get('/:id/whatsapp-sessions', asyncRoute(leadController.listLeadWhatsAppSessions));
router.post('/:id/whatsapp-messages', requireRole('ADMIN', 'MANAGER', 'SALES'), asyncRoute(leadController.sendLeadWhatsAppMessage));
router.get('/:id/activities', asyncRoute(leadController.listLeadActivities));
router.get('/:id/messages', asyncRoute(leadController.listLeadMessages));
router.post('/:id/activities', asyncRoute(leadController.createLeadActivity));

export default router;
