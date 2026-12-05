/**
 * Acesso a dados das contas. Unico ficheiro do modulo que conhece o Prisma.
 */
import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';

/** Tudo o que o DTO do utilizador precisa, numa so ida a base de dados. */
export const userInclude = {
  memberships: {
    where: { status: 'ACTIVE', deletedAt: null },
    include: { church: { select: { id: true, slug: true, name: true } } },
    orderBy: { joinedAt: 'asc' },
  },
} satisfies Prisma.UserInclude;

export type UserWithMemberships = Prisma.UserGetPayload<{ include: typeof userInclude }>;

export const authRepository = {
  findByEmail(email: string) {
    return prisma.user.findFirst({
      where: { email, deletedAt: null },
      include: userInclude,
    });
  },

  findById(id: string) {
    return prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: userInclude,
    });
  },

  findByPhone(phone: string) {
    return prisma.user.findFirst({ where: { phone, deletedAt: null }, select: { id: true } });
  },

  findChurchBySlug(slug: string) {
    return prisma.church.findFirst({
      where: { slug, deletedAt: null },
      select: { id: true, slug: true, name: true, status: true },
    });
  },

  create(data: Prisma.UserCreateInput) {
    return prisma.user.create({ data, include: userInclude });
  },

  update(id: string, data: Prisma.UserUpdateInput) {
    return prisma.user.update({ where: { id }, data, include: userInclude });
  },

  touchLastLogin(id: string) {
    return prisma.user.update({ where: { id }, data: { lastLoginAt: new Date() } });
  },

  findPasswordHash(id: string) {
    return prisma.user.findFirst({ where: { id, deletedAt: null }, select: { passwordHash: true } });
  },
};
