import { prisma } from '../database/index.js';
import { baileyService } from '../baileys/index.js';
import crypto from 'crypto';

const leadStatuses = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'];
const activityTypes = ['NOTE', 'CALL', 'EMAIL', 'WHATSAPP', 'MEETING'];

const normalizePhone = (value) => {
  if (!value) return null;
  const digits = String(value).replace(/\D/g, '');
  return digits || null;
};

const isValidEmail = (value) => !value || (
  String(value).length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value))
);

const leadInclude = {
  owner: { select: { id: true, username: true } },
  section: { select: { id: true, name: true } },
  _count: { select: { activities: true } }
};

const leadWhereForUser = (req) => ({
  organizationId: req.user.organizationId,
  sectionId: req.sectionId
});

export async function listLeads(req, res) {
  const where = leadWhereForUser(req);
  if (req.query.status) {
    if (!leadStatuses.includes(String(req.query.status))) {
      return res.status(400).json({ error: 'Invalid lead status filter' });
    }
    where.status = String(req.query.status);
  }
  const search = String(req.query.q || '').trim();
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { phone: { contains: search } },
      { email: { contains: search } },
      { company: { contains: search } }
    ];
  }
  const leads = await prisma.lead.findMany({
    where,
    include: leadInclude,
    orderBy: { updatedAt: 'desc' },
    take: 500
  });
  res.json(leads);
}

export async function listLeadAssignees(req, res) {
  const memberships = await prisma.userSection.findMany({
    where: {
      sectionId: req.sectionId,
      user: {
        organizationId: req.user.organizationId,
        isActive: true,
        role: { in: ['MANAGER', 'SALES'] }
      }
    },
    select: { user: { select: { id: true, username: true } } },
    orderBy: { user: { username: 'asc' } }
  });
  res.json(memberships.map(({ user }) => user));
}

export async function createLead(req, res) {
  const { name, phone, email, company, source, status, ownerId } = req.body || {};
  const normalizedName = String(name || '').trim();
  const normalizedPhone = normalizePhone(phone);
  const normalizedEmail = email ? String(email).trim().toLowerCase() : null;
  const selectedStatus = status || 'NEW';
  if (!normalizedName || normalizedName.length > 200) return res.status(400).json({ error: 'Lead name must contain 1 to 200 characters' });
  if (phone && (!normalizedPhone || normalizedPhone.length < 7 || normalizedPhone.length > 15)) {
    return res.status(400).json({ error: 'Enter a phone number with 7 to 15 digits' });
  }
  if (!isValidEmail(normalizedEmail)) return res.status(400).json({ error: 'Enter a valid email address' });
  if (!leadStatuses.includes(selectedStatus)) return res.status(400).json({ error: 'Invalid lead status' });

  let assignedOwnerId = req.user.id;
  if (req.user.role === 'ADMIN' || req.user.role === 'MANAGER') {
    assignedOwnerId = ownerId || null;
    if (assignedOwnerId) {
      const membership = await prisma.userSection.findFirst({
        where: {
          userId: assignedOwnerId,
          sectionId: req.sectionId,
          user: { organizationId: req.user.organizationId, isActive: true }
        }
      });
      if (!membership) return res.status(400).json({ error: 'Lead owner must belong to this section' });
    }
  }

  const lead = await prisma.lead.create({
    data: {
      organizationId: req.user.organizationId,
      sectionId: req.sectionId,
      createdById: req.user.id,
      ownerId: assignedOwnerId,
      name: normalizedName,
      phone: phone ? String(phone).trim() : null,
      normalizedPhone,
      email: normalizedEmail,
      company: company ? String(company).trim() : null,
      source: source ? String(source).trim() : null,
      status: selectedStatus
    },
    include: leadInclude
  });
  res.status(201).json(lead);
}

export async function updateLead(req, res) {
  const baseWhere = leadWhereForUser(req);
  const lead = await prisma.lead.findFirst({
    where: { id: req.params.id, ...baseWhere }
  });
  if (!lead) return res.status(404).json({ error: 'Lead not found' });

  const { name, phone, email, company, source, status, ownerId } = req.body || {};
  if (status !== undefined && !leadStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid lead status' });
  }
  if (name !== undefined && !String(name).trim()) {
    return res.status(400).json({ error: 'Lead name cannot be empty' });
  }
  if (name !== undefined && String(name).trim().length > 200) {
    return res.status(400).json({ error: 'Lead name must not exceed 200 characters' });
  }
  if (phone !== undefined && phone && (!normalizePhone(phone) || normalizePhone(phone).length < 7 || normalizePhone(phone).length > 15)) {
    return res.status(400).json({ error: 'Enter a phone number with 7 to 15 digits' });
  }
  if (email !== undefined && !isValidEmail(email)) {
    return res.status(400).json({ error: 'Enter a valid email address' });
  }
  if (ownerId !== undefined && req.user.role !== 'ADMIN' && req.user.role !== 'MANAGER') {
    return res.status(403).json({ error: 'Only administrators and managers can reassign leads' });
  }
  if (ownerId) {
    const membership = await prisma.userSection.findFirst({
      where: {
        userId: ownerId,
        sectionId: req.sectionId,
        user: { organizationId: req.user.organizationId, isActive: true }
      }
    });
    if (!membership) return res.status(400).json({ error: 'Lead owner must belong to this section' });
  }

  const updated = await prisma.lead.update({
    where: { id: lead.id },
    data: {
      ...(name === undefined ? {} : { name: String(name).trim() }),
      ...(phone === undefined ? {} : { phone: phone ? String(phone).trim() : null, normalizedPhone: normalizePhone(phone) }),
      ...(email === undefined ? {} : { email: email ? String(email).trim().toLowerCase() : null }),
      ...(company === undefined ? {} : { company: company ? String(company).trim() : null }),
      ...(source === undefined ? {} : { source: source ? String(source).trim() : null }),
      ...(status === undefined ? {} : { status }),
      ...(ownerId === undefined ? {} : { ownerId: ownerId || null })
    },
    include: leadInclude
  });
  res.json(updated);
}

export async function listLeadActivities(req, res) {
  const lead = await prisma.lead.findFirst({
    where: { id: req.params.id, ...leadWhereForUser(req) },
    select: { id: true }
  });
  if (!lead) return res.status(404).json({ error: 'Lead not found' });

  const activities = await prisma.leadActivity.findMany({
    where: { leadId: lead.id },
    include: { user: { select: { id: true, username: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(activities);
}

export async function listLeadMessages(req, res) {
  const lead = await prisma.lead.findFirst({
    where: { id: req.params.id, ...leadWhereForUser(req) },
    select: { id: true }
  });
  if (!lead) return res.status(404).json({ error: 'Lead not found' });

  const messages = await prisma.message.findMany({
    where: { leadId: lead.id },
    orderBy: { createdAt: 'desc' },
    take: 100
  });
  res.json(messages);
}

export async function listLeadWhatsAppSessions(req, res) {
  const lead = await prisma.lead.findFirst({
    where: { id: req.params.id, ...leadWhereForUser(req) },
    select: { id: true }
  });
  if (!lead) return res.status(404).json({ error: 'Lead not found' });

  const sessions = await prisma.session.findMany({
    where: { sectionId: req.sectionId, status: 'CONNECTED' },
    select: { id: true, name: true, sessionId: true },
    orderBy: { name: 'asc' }
  });
  res.json(sessions);
}

export async function sendLeadWhatsAppMessage(req, res) {
  const lead = await prisma.lead.findFirst({
    where: { id: req.params.id, ...leadWhereForUser(req) }
  });
  if (!lead) return res.status(404).json({ error: 'Lead not found' });
  if (!lead.phone || !lead.normalizedPhone) {
    return res.status(400).json({ error: 'This lead has no valid phone number' });
  }

  const text = String(req.body?.text || '').trim();
  const sessionId = req.body?.sessionId;
  if (!text || text.length > 4096) {
    return res.status(400).json({ error: 'Message must contain 1 to 4096 characters' });
  }
  if (!sessionId) return res.status(400).json({ error: 'WhatsApp session is required' });

  const session = await prisma.session.findFirst({
    where: { id: sessionId, sectionId: req.sectionId, status: 'CONNECTED' }
  });
  if (!session) return res.status(400).json({ error: 'No connected WhatsApp session is available for this section' });

  const remoteJid = `${lead.normalizedPhone}@s.whatsapp.net`;
  await baileyService.sendMessage(session.sessionId, remoteJid, { text });
  const message = await prisma.message.create({
    data: {
      leadId: lead.id,
      contactName: lead.name,
      remoteJid,
      messageId: `crm-${crypto.randomUUID()}`,
      sender: session.sessionId,
      sessionId: session.sessionId,
      text,
      timestamp: Math.floor(Date.now() / 1000)
    }
  });
  res.status(201).json(message);
}

export async function createLeadActivity(req, res) {
  const lead = await prisma.lead.findFirst({
    where: { id: req.params.id, ...leadWhereForUser(req) },
    select: { id: true }
  });
  if (!lead) return res.status(404).json({ error: 'Lead not found' });

  const content = String(req.body?.content || '').trim();
  const type = req.body?.type || 'NOTE';
  if (!content || content.length > 5000) return res.status(400).json({ error: 'Activity content must contain 1 to 5000 characters' });
  if (!activityTypes.includes(type)) return res.status(400).json({ error: 'Invalid activity type' });

  const activity = await prisma.leadActivity.create({
    data: { leadId: lead.id, userId: req.user.id, type, content },
    include: { user: { select: { id: true, username: true } } }
  });
  res.status(201).json(activity);
}

export { leadStatuses };
