import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../lib/errors.js';
import type { ChurchRecord } from './churches.repository.js';

const repository = vi.hoisted(() => ({
  list: vi.fn(),
  findById: vi.fn(),
  findBySlug: vi.fn(),
  create: vi.fn(),
}));

vi.mock('./churches.repository.js', () => ({ churchesRepository: repository }));

const { createChurch, getChurchById, listChurches } = await import('./churches.service.js');

function makeChurch(overrides: Partial<ChurchRecord> = {}): ChurchRecord {
  return {
    id: 'church-1',
    slug: 'igreja-exemplo',
    name: 'Igreja Exemplo',
    legalName: null,
    status: 'ACTIVE',
    email: null,
    phone: null,
    address: null,
    city: null,
    province: null,
    logoUrl: null,
    primaryColor: '#2f7df0',
    locale: 'pt-MZ',
    currency: 'MZN',
    timezone: 'Africa/Maputo',
    settings: null,
    createdAt: new Date('2026-01-15T10:00:00.000Z'),
    updatedAt: new Date('2026-01-15T10:00:00.000Z'),
    deletedAt: null,
    ...overrides,
  } as ChurchRecord;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('listChurches', () => {
  it('devolve dados serializados e metadados de paginacao', async () => {
    repository.list.mockResolvedValue({ data: [makeChurch()], total: 45 });

    const result = await listChurches({ page: 2, pageSize: 20 });

    expect(repository.list).toHaveBeenCalledWith({ where: {}, skip: 20, take: 20 });
    expect(result.meta).toMatchObject({ page: 2, total: 45, totalPages: 3, hasNext: true });
    expect(result.data[0]?.createdAt).toBe('2026-01-15T10:00:00.000Z');
  });

  it('traduz pesquisa e filtro para o where do Prisma', async () => {
    repository.list.mockResolvedValue({ data: [], total: 0 });

    await listChurches({ page: 1, pageSize: 20, q: 'exemplo', status: 'ACTIVE' });

    expect(repository.list).toHaveBeenCalledWith({
      where: {
        status: 'ACTIVE',
        OR: [
          { name: { contains: 'exemplo', mode: 'insensitive' } },
          { slug: { contains: 'exemplo', mode: 'insensitive' } },
        ],
      },
      skip: 0,
      take: 20,
    });
  });
});

describe('getChurchById', () => {
  it('lanca NOT_FOUND quando a igreja nao existe', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(getChurchById('nao-existe')).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    });
  });
});

describe('createChurch', () => {
  it('recusa um slug ja usado com 409', async () => {
    repository.findBySlug.mockResolvedValue(makeChurch());

    const error = await createChurch({ name: 'Outra', slug: 'igreja-exemplo' }).catch((e) => e);

    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(409);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('cria quando o slug esta livre', async () => {
    repository.findBySlug.mockResolvedValue(null);
    repository.create.mockResolvedValue(makeChurch({ id: 'church-2', slug: 'nova-igreja' }));

    const church = await createChurch({ name: 'Nova Igreja', slug: 'nova-igreja' });

    expect(church).toMatchObject({ id: 'church-2', slug: 'nova-igreja' });
  });
});
