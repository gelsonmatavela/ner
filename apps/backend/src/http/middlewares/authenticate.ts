/**
 * Autenticacao e permissoes.
 *
 * Tres middlewares, para tres situacoes diferentes:
 *
 *   authenticate   -> e preciso estar autenticado. Sem token, 401.
 *   optionalAuth   -> se houver token, preenche `req.auth`; se nao houver,
 *                     deixa passar. E o que permite doar sem conta.
 *   requireRole    -> e preciso um papel minimo NA IGREJA DA ROTA.
 *
 * A decisao de acesso e sempre do backend. O frontend esconde botoes por
 * conveniencia; esconder nao e proteger.
 */
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { hasAtLeastRole, type Role } from '@igreja/shared';
import { forbidden, unauthenticated } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { readBearerToken, verifyAccessToken } from '../../lib/tokens.js';

async function resolveAuth(req: Request): Promise<Express.AuthContext | null> {
  const token = readBearerToken(req.header('Authorization'));
  if (!token) return null;

  const claims = await verifyAccessToken(token);

  return {
    userId: claims.userId,
    isSuperAdmin: claims.isSuperAdmin,
    ...(claims.churchId ? { churchId: claims.churchId } : {}),
    ...(claims.role ? { role: claims.role } : {}),
  };
}

export const authenticate: RequestHandler = (req, _res, next) => {
  resolveAuth(req)
    .then((auth) => {
      if (!auth) throw unauthenticated();
      req.auth = auth;
      next();
    })
    .catch(next);
};

/**
 * Preenche `req.auth` quando ha token valido e segue em frente quando nao ha.
 *
 * Um token INVALIDO (expirado, adulterado) e tratado como ausencia de sessao,
 * nao como erro: quem quer so doar nao deve ser impedido por uma sessao velha
 * que ficou esquecida no browser.
 */
export const optionalAuth: RequestHandler = (req, _res, next) => {
  resolveAuth(req)
    .then((auth) => {
      if (auth) req.auth = auth;
      next();
    })
    .catch(() => next());
};

/**
 * Le o papel na igreja da rota e segue em frente, sem recusar nada.
 *
 * Serve para as rotas em que o papel MUDA a resposta mas nao a autoriza: o
 * detalhe de uma encomenda, por exemplo, que o comprador ve por ser dono e o
 * tesoureiro ve por ser tesoureiro. Deve correr depois de `optionalAuth`.
 */
/**
 * O id da igreja desta rota.
 *
 * Prefere o que o `resolveChurch` resolveu, porque nas rotas publicas o
 * parametro e o SLUG ("ner") e nao o id. Procurar uma Membership por
 * `churchId: 'ner'` nao encontra nada e dava um "nao pertence a esta igreja"
 * a quem pertence. O fallback para os params serve as rotas que ja recebem o
 * id directamente.
 *
 * Nao se pode ler isto de `req.params`: o Express reconstroi os params a cada
 * camada, e o `resolveChurch` corre noutra (ver `resolve-church.ts`).
 */
function churchIdFrom(req: Request): string | undefined {
  if (req.churchId) return req.churchId;
  const raw = req.params['churchId'];
  return typeof raw === 'string' ? raw : undefined;
}

export const attachMembership: RequestHandler = (req, _res, next) => {
  void (async () => {
    const churchId = churchIdFrom(req);
    if (!req.auth || !churchId) return;

    const membership = await prisma.membership.findFirst({
      where: { churchId, userId: req.auth.userId, status: 'ACTIVE', deletedAt: null },
      select: { role: true },
    });

    if (membership) {
      req.auth.churchId = churchId;
      req.auth.role = membership.role;
    } else {
      // Sem membership activa nesta igreja, o papel que vier do token nao
      // vale aqui -- apagá-lo evita que uma rota o leia por engano.
      delete req.auth.role;
    }
  })().then(() => next(), next);
};

/**
 * Exige um papel minimo na igreja da rota (`:churchId`).
 *
 * O papel e lido da base de dados a cada pedido e nao do token. O token dura
 * 15 minutos; tirar o cargo a alguem tem de produzir efeito agora, nao daqui
 * a um quarto de hora.
 */
export function requireRole(minimum: Role): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    void (async () => {
      if (!req.auth) throw unauthenticated();

      // O super administrador da plataforma passa em qualquer igreja.
      if (req.auth.isSuperAdmin) return;

      const churchId = churchIdFrom(req);
      if (!churchId) throw forbidden('Esta accao tem de indicar a igreja.');

      const membership = await prisma.membership.findFirst({
        where: {
          churchId,
          userId: req.auth.userId,
          status: 'ACTIVE',
          deletedAt: null,
        },
        select: { role: true },
      });

      if (!membership) {
        throw forbidden('Nao pertence a esta igreja.');
      }
      if (!hasAtLeastRole(membership.role, minimum)) {
        throw forbidden('Nao tem permissao para esta accao.');
      }

      req.auth.churchId = churchId;
      req.auth.role = membership.role;
    })().then(() => next(), next);
  };
}
