import { Router } from 'express';
import crypto from 'crypto';
import { io } from './app.js';
import { prisma } from './database/index.js';
import { hashPassword, verifyPassword } from './auth/passwords.js';
import { roles } from './auth/roles.js';

const router = Router();
const tokenTtlMs = Number(process.env.AUTH_TOKEN_TTL_MS || 24 * 60 * 60 * 1000);
const allowedRoles = roles;

const base64url = (value) => Buffer.from(value).toString('base64url');
const authSecret = () => {
  const secret = process.env.AUTH_SECRET || process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret.length < 32)) {
    throw new Error('AUTH_SECRET must contain at least 32 characters in production');
  }
  return secret || 'change-me-development-secret';
};

const sign = (payload) => {
  const encodedPayload = base64url(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', authSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
};

const verify = (token) => {
  try {
    if (!token || !token.includes('.')) return null;
    const [encodedPayload, signature] = token.split('.');
    const expected = crypto
      .createHmac('sha256', authSecret())
      .update(encodedPayload)
      .digest('base64url');

    const providedBuffer = Buffer.from(signature || '');
    const expectedBuffer = Buffer.from(expected);
    if (providedBuffer.length !== expectedBuffer.length) return null;
    if (!crypto.timingSafeEqual(providedBuffer, expectedBuffer)) return null;

    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (!payload.sub || !payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
};

const publicUser = async (user) => {
  const sections = user.role === 'ADMIN' || user.role === 'MANAGER'
    ? await prisma.section.findMany({
      where: { organizationId: user.organizationId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' }
    })
    : user.memberships.map(({ section }) => ({ id: section.id, name: section.name }));

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    organizationId: user.organizationId,
    sections
  };
};

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const validRole = (role) => allowedRoles.includes(role);
const normalizeEmail = (email) => email ? String(email).trim().toLowerCase() : null;
const validEmail = (email) => !email || (email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));

export const verifyToken = (token) => verify(token);

export const requireAuth = (req, res, next) => {
  if (process.env.AUTH_DISABLED === 'true' && process.env.NODE_ENV !== 'production') {
    req.user = { id: null, role: 'ADMIN', organizationId: null, sections: [] };
    return next();
  }

  const header = req.headers.authorization || '';
  const payload = verify(header.startsWith('Bearer ') ? header.slice(7) : null);
  if (!payload) return res.status(401).json({ error: 'Authentication required' });

  prisma.user.findUnique({
    where: { id: payload.sub },
    include: { memberships: { include: { section: true } } }
  }).then(async (user) => {
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    req.user = await publicUser(user);
    next();
  }).catch(next);
};

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
};

router.post('/login', asyncRoute(async (req, res) => {
  const { username, email, password } = req.body || {};
  const identifier = String(username || email || '').trim();
  if (!identifier || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Username/email and password are required' });
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { username: identifier },
        { email: identifier.toLowerCase() }
      ]
    },
    include: { memberships: { include: { section: true } } }
  });
  if (!user || !user.isActive || !(await verifyPassword(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid username/email or password' });
  }

  const safeUser = await publicUser(user);
  const token = sign({ sub: user.id, exp: Date.now() + tokenTtlMs });
  res.json({ token, user: safeUser, expiresInMs: tokenTtlMs });
}));

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.get('/sections', requireAuth, requireRole('ADMIN'), asyncRoute(async (req, res) => {
  const sections = await prisma.section.findMany({
    where: { organizationId: req.user.organizationId },
    orderBy: { name: 'asc' }
  });
  res.json(sections);
}));

router.post('/sections', requireAuth, requireRole('ADMIN'), asyncRoute(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name || name.length > 100) return res.status(400).json({ error: 'Section name must contain 1 to 100 characters' });

  const section = await prisma.section.create({
    data: { name, organizationId: req.user.organizationId }
  });
  res.status(201).json(section);
}));

router.patch('/sections/:id', requireAuth, requireRole('ADMIN'), asyncRoute(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name || name.length > 100) return res.status(400).json({ error: 'Section name must contain 1 to 100 characters' });

  const section = await prisma.section.findFirst({
    where: { id: req.params.id, organizationId: req.user.organizationId },
    select: { id: true }
  });
  if (!section) return res.status(404).json({ error: 'Section not found' });

  const updated = await prisma.section.update({
    where: { id: section.id },
    data: { name }
  });
  res.json(updated);
}));

router.get('/users', requireAuth, requireRole('ADMIN'), asyncRoute(async (req, res) => {
  const users = await prisma.user.findMany({
    where: { organizationId: req.user.organizationId },
    include: { memberships: { include: { section: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(await Promise.all(users.map(publicUser)));
}));

router.post('/users', requireAuth, requireRole('ADMIN'), asyncRoute(async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  const role = req.body?.role || 'SALES';
  const sectionIds = Array.isArray(req.body?.sectionIds) ? [...new Set(req.body.sectionIds)] : [];

  if (username.length < 3 || username.length > 64 || !/^[a-zA-Z0-9._-]+$/.test(username)
    || typeof password !== 'string' || password.length < 12 || password.length > 128) {
    return res.status(400).json({ error: 'Use a 3–64 character username and a 12–128 character password' });
  }
  if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address' });
  if (!validRole(role)) return res.status(400).json({ error: 'Invalid role' });
  if (role === 'SALES' && sectionIds.length === 0) {
    return res.status(400).json({ error: 'Select at least one section for this user' });
  }

  const sections = await prisma.section.findMany({
    where: { id: { in: sectionIds }, organizationId: req.user.organizationId },
    select: { id: true }
  });
  if (sections.length !== sectionIds.length) {
    return res.status(400).json({ error: 'One or more sections are invalid' });
  }

  const user = await prisma.user.create({
    data: {
      organizationId: req.user.organizationId,
      username,
      email,
      passwordHash: await hashPassword(password),
      role,
      ...(role === 'SALES' ? {
        memberships: {
          create: sectionIds.map((sectionId) => ({ sectionId }))
        }
      } : {})
    },
    include: { memberships: { include: { section: true } } }
  });
  res.status(201).json(await publicUser(user));
}));

router.patch('/users/:id', requireAuth, requireRole('ADMIN'), asyncRoute(async (req, res) => {
  const currentUser = await prisma.user.findFirst({
    where: { id: req.params.id, organizationId: req.user.organizationId },
    include: { memberships: true }
  });
  if (!currentUser) return res.status(404).json({ error: 'User not found' });

  const { isActive, role, sectionIds, password } = req.body || {};
  if (isActive !== undefined && typeof isActive !== 'boolean') {
    return res.status(400).json({ error: 'isActive must be a boolean' });
  }
  if (role !== undefined && !validRole(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  if (currentUser.id === req.user.id && isActive === false) {
    return res.status(400).json({ error: 'You cannot deactivate your own account' });
  }
  if (password !== undefined && (typeof password !== 'string' || password.length < 12 || password.length > 128)) {
    return res.status(400).json({ error: 'Password must be between 12 and 128 characters' });
  }

  const nextRole = role || currentUser.role;
  const nextSectionIds = sectionIds === undefined
    ? currentUser.memberships.map((membership) => membership.sectionId)
    : [...new Set(Array.isArray(sectionIds) ? sectionIds : [])];
  if (nextRole === 'SALES' && nextSectionIds.length === 0) {
    return res.status(400).json({ error: 'Select at least one section for this user' });
  }

  if (sectionIds !== undefined) {
    const sections = await prisma.section.findMany({
      where: { id: { in: nextSectionIds }, organizationId: req.user.organizationId },
      select: { id: true }
    });
    if (sections.length !== nextSectionIds.length) {
      return res.status(400).json({ error: 'One or more sections are invalid' });
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (sectionIds !== undefined || nextRole !== 'SALES') {
      await tx.userSection.deleteMany({ where: { userId: currentUser.id } });
    }
    return tx.user.update({
      where: { id: currentUser.id },
      data: {
        ...(isActive === undefined ? {} : { isActive: Boolean(isActive) }),
        ...(role === undefined ? {} : { role }),
        ...(password === undefined ? {} : { passwordHash: await hashPassword(password) }),
        ...(nextRole === 'SALES' && (sectionIds !== undefined || currentUser.role !== 'SALES')
          ? { memberships: { create: nextSectionIds.map((sectionId) => ({ sectionId })) } }
          : {})
      },
      include: { memberships: { include: { section: true } } }
    });
  });

  io.in(`user:${currentUser.id}`).disconnectSockets(true);
  res.json(await publicUser(updated));
}));

export default router;
