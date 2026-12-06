import { prisma } from './index.js';
import { hashPassword } from '../auth/passwords.js';

export async function bootstrapDatabase() {
  await prisma.user.updateMany({
    where: { role: 'VIEWER' },
    data: { role: 'SALES' }
  });

  const organization = await prisma.organization.upsert({
    where: { slug: 'default' },
    update: {},
    create: { name: process.env.ORGANIZATION_NAME || 'Default organization', slug: 'default' }
  });

  await prisma.section.upsert({
    where: { organizationId_name: { organizationId: organization.id, name: 'General' } },
    update: {},
    create: { organizationId: organization.id, name: 'General' }
  });

  const existingAdmin = await prisma.user.findFirst({
    where: { organizationId: organization.id, role: 'ADMIN' }
  });
  if (existingAdmin) return;

  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 12 || password.length > 128) {
    throw new Error('ADMIN_PASSWORD must contain 12 to 128 characters to create the initial administrator account');
  }

  await prisma.user.create({
    data: {
      organizationId: organization.id,
      username,
      email: process.env.ADMIN_EMAIL || null,
      passwordHash: await hashPassword(password),
      role: 'ADMIN'
    }
  });
}
