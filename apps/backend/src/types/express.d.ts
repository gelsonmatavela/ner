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
      /**
       * Id da igreja depois de o slug da rota ser resolvido.
       *
       * Vive aqui, e nao em `params.churchId`, porque o Express reconstroi o
       * `req.params` em CADA camada a partir do URL: o que um middleware
       * montado com `router.use()` la escreve perde-se antes de o controller
       * correr. Esta propriedade e do pedido, nao da camada, e sobrevive.
       *
       * Quem o le e o `parseRequest` (ver `http/handler.ts`), que o sobrepoe
       * aos params antes de os validar -- assim os controllers continuam a ler
       * `params.churchId` sem saberem de nada disto.
       */
      churchId?: string;
    }
  }
}

export {};
