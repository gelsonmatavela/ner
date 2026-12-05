/**
 * Atalhos para os tipos que as apps usam mais.
 *
 * Em vez de escrever
 *   components['schemas']['Church']
 * escreve-se
 *   Church
 */
import type { components } from './generated/schema.js';

export type Schemas = components['schemas'];

export type Church = Schemas['Church'];
export type ChurchList = Schemas['ChurchList'];
export type CreateChurchInput = Schemas['CreateChurchInput'];
export type PaginationMeta = Schemas['PaginationMeta'];
export type ErrorResponse = Schemas['ErrorResponse'];
