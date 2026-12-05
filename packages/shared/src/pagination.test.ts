import { describe, expect, it } from 'vitest';
import { buildPaginationMeta, toSkipTake } from './pagination.js';

describe('buildPaginationMeta', () => {
  it('calcula totais e navegacao', () => {
    expect(buildPaginationMeta({ page: 1, pageSize: 20 }, 45)).toEqual({
      page: 1,
      pageSize: 20,
      total: 45,
      totalPages: 3,
      hasNext: true,
      hasPrevious: false,
    });

    expect(buildPaginationMeta({ page: 3, pageSize: 20 }, 45)).toMatchObject({
      hasNext: false,
      hasPrevious: true,
    });
  });

  it('lida com lista vazia', () => {
    expect(buildPaginationMeta({ page: 1, pageSize: 20 }, 0)).toMatchObject({
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    });
  });
});

describe('toSkipTake', () => {
  it('converte para o formato do Prisma', () => {
    expect(toSkipTake({ page: 1, pageSize: 20 })).toEqual({ skip: 0, take: 20 });
    expect(toSkipTake({ page: 3, pageSize: 20 })).toEqual({ skip: 40, take: 20 });
  });
});
