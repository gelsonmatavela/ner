/**
 * Regras de negocio das igrejas (tenants).
 *
 * O service nao conhece o Express nem o Prisma: recebe dados ja validados,
 * devolve DTOs prontos a serializar e lanca AppError quando a regra falha.
 */
import type { Paginated } from '@igreja/shared';
import { buildPaginationMeta, toSkipTake } from '@igreja/shared';
import { conflict, notFound } from '../../lib/errors.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { ChurchRecord } from './churches.repository.js';
import { churchesRepository } from './churches.repository.js';
import type { ChurchDto, CreateChurchInput, ListChurchesQuery } from './churches.schemas.js';

/** Prisma -> DTO. As datas saem sempre em ISO 8601 (UTC). */
export function toChurchDto(church: ChurchRecord): ChurchDto {
  return {
    id: church.id,
    slug: church.slug,
    name: church.name,
    legalName: church.legalName,
    status: church.status,
    email: church.email,
    phone: church.phone,
    address: church.address,
    city: church.city,
    province: church.province,
    logoUrl: church.logoUrl,
    primaryColor: church.primaryColor,
    locale: church.locale,
    currency: church.currency,
    timezone: church.timezone,
    createdAt: church.createdAt.toISOString(),
    updatedAt: church.updatedAt.toISOString(),
  };
}

export async function listChurches(query: ListChurchesQuery): Promise<Paginated<ChurchDto>> {
  const where: Prisma.ChurchWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.q) {
    where.OR = [
      { name: { contains: query.q, mode: 'insensitive' } },
      { slug: { contains: query.q, mode: 'insensitive' } },
    ];
  }

  const { skip, take } = toSkipTake(query);
  const { data, total } = await churchesRepository.list({ where, skip, take });

  return {
    data: data.map(toChurchDto),
    meta: buildPaginationMeta(query, total),
  };
}

export async function getChurchById(id: string): Promise<ChurchDto> {
  const church = await churchesRepository.findById(id);
  if (!church) throw notFound('Igreja', 'Igreja nao encontrada.');
  return toChurchDto(church);
}

/** Usado pela Platform para resolver /[igreja] a partir do slug. */
export async function getChurchBySlug(slug: string): Promise<ChurchDto> {
  const church = await churchesRepository.findBySlug(slug);
  if (!church) throw notFound('Igreja', 'Igreja nao encontrada.');
  return toChurchDto(church);
}

export async function createChurch(input: CreateChurchInput): Promise<ChurchDto> {
  const existing = await churchesRepository.findBySlug(input.slug);
  if (existing) {
    throw conflict(`Ja existe uma igreja com o endereco "${input.slug}".`, { field: 'slug' });
  }

  const church = await churchesRepository.create(input);
  return toChurchDto(church);
}
