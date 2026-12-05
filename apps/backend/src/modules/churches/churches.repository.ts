/**
 * Camada de acesso a dados. E o unico sitio do modulo que conhece o Prisma --
 * o service trabalha so com estas funcoes.
 *
 * Soft delete: nada aqui devolve registos com deletedAt preenchido.
 */
import type { Church, Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';

export type ChurchRecord = Church;

function activeFilter(where: Prisma.ChurchWhereInput = {}): Prisma.ChurchWhereInput {
  return { ...where, deletedAt: null };
}

export const churchesRepository = {
  async list(params: { where: Prisma.ChurchWhereInput; skip: number; take: number }) {
    const where = activeFilter(params.where);

    const [data, total] = await Promise.all([
      prisma.church.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.church.count({ where }),
    ]);

    return { data, total };
  },

  findById(id: string) {
    return prisma.church.findFirst({ where: activeFilter({ id }) });
  },

  findBySlug(slug: string) {
    return prisma.church.findFirst({ where: activeFilter({ slug }) });
  },

  create(data: Prisma.ChurchCreateInput) {
    return prisma.church.create({ data });
  },
};
