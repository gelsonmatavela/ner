import 'server-only';

import { api } from './api';
import { CHURCH_SLUG } from './church';
import type { Church } from './types';

/** Os dados da igreja que este painel gere. */
export function getChurch(): Promise<Church> {
  return api<Church>(`/v1/churches/slug/${CHURCH_SLUG}`);
}
