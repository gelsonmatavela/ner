import rateLimit from 'express-rate-limit';
import { env, isTest } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';

/**
 * Limite global de pedidos por IP. Rotas sensiveis (login, pagamentos) vao
 * ter limites proprios mais apertados nas fases seguintes.
 */
export const globalRateLimit = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Nos testes o limite seria partilhado entre casos e torna-los-ia instaveis.
  skip: () => isTest,
  handler: (_req, _res, next) => {
    next(new AppError('RATE_LIMITED', 'Demasiados pedidos. Tente novamente dentro de instantes.'));
  },
});

/**
 * Limite das rotas que aceitam palavras-passe.
 *
 * Cinco por minuto por IP. Nao impede um ataque distribuido, mas corta o caso
 * comum: um guiao a correr uma lista de palavras-passe de um so sitio.
 */
export const authRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Conta so os pedidos que falham: quem entra a primeira nao gasta quota.
  skipSuccessfulRequests: true,
  skip: () => isTest,
  handler: (_req, _res, next) => {
    next(
      new AppError(
        'RATE_LIMITED',
        'Demasiadas tentativas. Aguarde um minuto antes de tentar outra vez.',
      ),
    );
  },
});

/**
 * Limite das rotas que mexem dinheiro na gateway (checkout e liquidacoes).
 *
 * Apertado de proposito: cada pedido cria uma cobranca ou um pagamento REAL no
 * NetShop. Dez por minuto chega para quem erra o PIN e repete, e nao chega
 * para quem decide experimentar um guiao.
 */
export const checkoutRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => isTest,
  handler: (_req, _res, next) => {
    next(
      new AppError(
        'RATE_LIMITED',
        'Demasiadas tentativas de pagamento. Aguarde um minuto antes de repetir.',
      ),
    );
  },
});
