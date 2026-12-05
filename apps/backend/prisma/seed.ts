/**
 * Dados minimos para desenvolver: uma igreja, um super admin e um membro.
 *
 * Correr com: pnpm --filter backend db:seed
 * E idempotente (upsert), por isso pode correr as vezes que forem precisas.
 */
import 'dotenv/config';
import { scryptSync, randomBytes } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const connectionString = process.env['DATABASE_URL'];
if (!connectionString) {
  process.stderr.write('DATABASE_URL nao definido. Copie .env.example para .env.\n');
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

/**
 * Hash provisorio ate o modulo de auth (fase 2) escolher o algoritmo
 * definitivo -- a ideia e nunca haver uma password em claro na base de dados.
 */
function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

async function main() {
  const church = await prisma.church.upsert({
    where: { slug: 'igreja-exemplo' },
    update: {},
    create: {
      slug: 'igreja-exemplo',
      name: 'Igreja Exemplo',
      legalName: 'Igreja Exemplo, Associacao Religiosa',
      status: 'ACTIVE',
      email: 'geral@igrejaexemplo.co.mz',
      phone: '+258841234567',
      city: 'Maputo',
      province: 'Maputo Cidade',
      primaryColor: '#2f7df0',
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@igrejaexemplo.co.mz' },
    update: {},
    create: {
      email: 'admin@igrejaexemplo.co.mz',
      name: 'Administrador',
      phone: '+258841234567',
      passwordHash: hashPassword('mudar-esta-password'),
      isSuperAdmin: true,
      emailVerifiedAt: new Date(),
    },
  });

  const member = await prisma.user.upsert({
    where: { email: 'crente@igrejaexemplo.co.mz' },
    update: {},
    create: {
      email: 'crente@igrejaexemplo.co.mz',
      name: 'Maria Crente',
      phone: '+258861234567',
      passwordHash: hashPassword('mudar-esta-password'),
    },
  });

  await prisma.membership.upsert({
    where: { churchId_userId: { churchId: church.id, userId: admin.id } },
    update: { role: 'CHURCH_ADMIN' },
    create: { churchId: church.id, userId: admin.id, role: 'CHURCH_ADMIN', status: 'ACTIVE' },
  });

  await prisma.membership.upsert({
    where: { churchId_userId: { churchId: church.id, userId: member.id } },
    update: {},
    create: {
      churchId: church.id,
      userId: member.id,
      role: 'MEMBER',
      status: 'ACTIVE',
      memberNumber: 'M-0001',
    },
  });

  process.stdout.write(
    `Seed concluido.\n  Igreja: ${church.name} (/${church.slug})\n  Admin:  ${admin.email}\n  Membro: ${member.email}\n  Password de ambos: mudar-esta-password\n`,
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
