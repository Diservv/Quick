import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../database/index.js';
import { requireRole } from '../auth.js';
import { canSalesAccessModule } from '../auth/roles.js';
import { salesSectionIds } from '../auth/sections.js';
import * as modules from '../controllers/modules.controller.js';

const router = Router();
const wrap = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

router.use((req, res, next) => {
  if (['ADMIN', 'MANAGER'].includes(req.user.role)) return next();
  if (req.user.role === 'SALES' && canSalesAccessModule(req.method, req.path)) return next();
  return res.status(403).json({ error: 'Insufficient permissions' });
});

router.use((req, res, next) => {
  const selectedSectionId = req.headers['x-section-id'];
  if (req.user.role === 'SALES' && selectedSectionId && !salesSectionIds(req).length) {
    return res.status(403).json({ error: 'Select a section you are authorized to access' });
  }
  next();
});

const requireSalesSession = (required = true) => wrap(async (req, res, next) => {
  if (req.user.role !== 'SALES') return next();
  const sessionId = req.params.sessionId || req.body?.sessionId || req.query.sessionId;
  if (!sessionId) {
    if (!required) return next();
    return res.status(400).json({ error: 'Select a WhatsApp session assigned to your section' });
  }

  const session = await prisma.session.findFirst({
    where: {
      sessionId: String(sessionId),
      sectionId: { in: salesSectionIds(req) }
    },
    select: { id: true }
  });
  if (!session) return res.status(403).json({ error: 'This WhatsApp session is not assigned to your sections' });
  next();
});

const requireSalesBroadcastAccess = wrap(async (req, res, next) => {
  if (req.user.role !== 'SALES') return next();
  const broadcast = await prisma.broadcast.findFirst({
    where: {
      id: req.params.id,
      sessionId: {
        in: (await prisma.session.findMany({
          where: { sectionId: { in: salesSectionIds(req) } },
          select: { sessionId: true }
        })).map((session) => session.sessionId)
      }
    },
    select: { id: true }
  });
  if (!broadcast) return res.status(404).json({ error: 'Broadcast not found' });
  next();
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, modules.ensureUploadDir()),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-z0-9._-]/gi, '_');
    cb(null, `${Date.now()}-${safeName}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

router.get('/agents', wrap(modules.getAgents));
router.post('/agents', wrap(modules.createAgent));
router.put('/agents/:id', wrap(modules.updateAgent));
router.delete('/agents/:id', wrap(modules.deleteAgent));

router.get('/executions', wrap(modules.getExecutions));
router.get('/conversations', wrap(modules.getConversations));
router.get('/messages', wrap(modules.getMessages));
router.post('/messages', requireSalesSession(), wrap(modules.createMessage));
router.get('/messaging/capabilities', wrap(modules.getMessagingCapabilities));
router.post('/messaging/send', requireSalesSession(), wrap(modules.sendAdvancedMessage));
router.get('/scheduler', requireRole('ADMIN', 'MANAGER'), wrap(modules.getScheduledMessages));
router.post('/scheduler', requireSalesSession(), wrap(modules.scheduleMessage));
router.delete('/scheduler/:sessionId/:id', requireRole('ADMIN', 'MANAGER'), wrap(modules.cancelScheduledMessage));
router.get('/auto-replies', wrap(modules.getAutoReplies));
router.put('/auto-replies', wrap(modules.saveAutoReplies));
router.get('/deleted-messages', wrap(modules.getDeletedMessages));
router.get('/search', wrap(modules.searchMessages));
router.post('/search', wrap(modules.searchMessages));
router.post('/typing', requireSalesSession(), wrap(modules.simulateTyping));
router.post('/read-receipts', wrap(modules.markRead));
router.post('/jid/plot', wrap(modules.plotJid));
router.post('/vcard', wrap(modules.createVCard));
router.post('/status', requireSalesSession(), wrap(modules.postStatus));
router.post('/groups', requireSalesSession(), wrap(modules.groupAction));
router.post('/privacy', requireSalesSession(), wrap(modules.privacyAction));

router.get('/broadcasts', wrap(modules.getBroadcasts));
router.post('/broadcasts', requireSalesSession(), wrap(modules.createBroadcast));
router.put('/broadcasts/:id', requireSalesBroadcastAccess, requireSalesSession(), wrap(modules.updateBroadcast));
router.post('/broadcasts/:id/run', requireSalesBroadcastAccess, wrap(modules.runBroadcast));
router.post('/broadcasts/:id/cancel', requireSalesBroadcastAccess, wrap(modules.cancelBroadcast));
router.delete('/broadcasts/:id', requireSalesBroadcastAccess, wrap(modules.deleteBroadcast));

router.get('/webhooks', wrap(modules.getWebhooks));
router.get('/api-docs', wrap(modules.getApiDocs));

router.get('/providers', wrap(modules.getProviders));
router.put('/providers/:id', wrap(modules.updateProvider));

router.get('/plugins', wrap(modules.getPlugins));
router.put('/plugins/:id', wrap(modules.updatePlugin));

router.get('/files', wrap(modules.getFiles));
router.post('/files', upload.single('file'), wrap(modules.uploadFile));
router.delete('/files/:id', wrap(modules.deleteFile));

router.get('/analytics', wrap(modules.getAnalytics));
router.get('/settings', wrap(modules.getSettings));
router.put('/settings', wrap(modules.updateSettings));
router.get('/env', requireRole('ADMIN'), wrap(modules.getEnv));
router.put('/env', requireRole('ADMIN'), wrap(modules.updateEnv));
router.get('/logs', wrap(modules.getLogs));

export default router;
