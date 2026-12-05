/**
 * Aceita o slug da igreja onde a rota espera o id.
 *
 * O site publico conhece a igreja por `ner`, nao por `clz8s6k1h0000qwer1234`.
 * Em vez de duplicar todas as rotas numa versao "publica", este middleware
 * troca o slug pelo id antes de o controller o ver -- a partir daqui, todo o
 * codigo a jusante continua a trabalhar so com ids.
 *
 * Cache de um minuto: o mapa slug -> id quase nunca muda, e sem ela cada
 * pedido de uma pagina de detalhe pagava uma consulta extra.
 */
import type { RequestHandler } from 'express';
import { notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { id: string; expiresAt: number }>();

/** Os ids do Prisma sao cuids: comecam por "c" e nao tem hifens. */
function looksLikeId(value: string): boolean {
  return /^c[a-z0-9]{20,}$/i.test(value);
}

export const resolveChurch: RequestHandler = (req, _res, next) => {
  void (async () => {
    const raw = req.params['churchId'];
    if (typeof raw !== 'string' || raw === '' || looksLikeId(raw)) return;

    const cached = cache.get(raw);
    if (cached && cached.expiresAt > Date.now()) {
      req.params['churchId'] = cached.id;
      return;
    }

    const church = await prisma.church.findFirst({
      where: { slug: raw, deletedAt: null },
      select: { id: true },
    });

    if (!church) throw notFound('Igreja', 'Igreja nao encontrada.');

    cache.set(raw, { id: church.id, expiresAt: Date.now() + CACHE_TTL_MS });
    req.params['churchId'] = church.id;
  })().then(() => next(), next);
};

/** Usado pelos testes e pelo seed, para nao arrastar estado entre casos. */
export function clearChurchCache(): void {
  cache.clear();
}
