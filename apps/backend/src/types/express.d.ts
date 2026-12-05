import type { Role } from '@igreja/shared';

/**
 * Extensoes ao Request do Express.
 *
 * `auth` e preenchido pelo middleware de autenticacao (fase 2). Fica declarado
 * desde ja para que os modulos escritos agora ja saibam onde ler o contexto do
 * utilizador e da igreja activa.
 */
declare global {
  namespace Express {
    interface AuthContext {
      userId: string;
      isSuperAdmin: boolean;
      /** Igreja activa do pedido (header X-Church-Id ou rota /churches/:churchId). */
      churchId?: string;
      role?: Role;
    }

    interface Request {
      // `id` (identificador de correlacao) vem da declaracao do pino-http.
      auth?: AuthContext;
    }
  }
}

export {};
