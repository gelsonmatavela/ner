/**
 * Ponte entre o Express e os controllers.
 *
 * `route()` recebe os schemas Zod do pedido e uma funcao que trabalha com
 * dados ja validados e tipados. Beneficios:
 *   - o controller nunca toca em req.body "any";
 *   - os mesmos schemas alimentam o OpenAPI (src/docs);
 *   - qualquer erro (incluindo ZodError) vai parar ao error handler central.
 *
 * Nota sobre o Express 5: req.query deixou de ser atribuivel, por isso os
 * valores validados sao entregues ao controller em vez de substituirem o req.
 */
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodType, z } from 'zod';
import { ZodError } from 'zod';
import { validationError } from '../lib/errors.js';

export interface RouteSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

type Parsed<T> = T extends ZodType ? z.output<T> : undefined;

export interface RouteInput<S extends RouteSchemas> {
  body: Parsed<S['body']>;
  query: Parsed<S['query']>;
  params: Parsed<S['params']>;
}

export interface RouteContext {
  req: Request;
  res: Response;
}

export interface RouteResult<T = unknown> {
  status: number;
  body: T;
  headers?: Record<string, string>;
}

export const ok = <T>(body: T): RouteResult<T> => ({ status: 200, body });

export const created = <T>(body: T, location?: string): RouteResult<T> => ({
  status: 201,
  body,
  ...(location ? { headers: { Location: location } } : {}),
});

export const noContent = (): RouteResult<null> => ({ status: 204, body: null });

/** Junta os erros de body, query e params numa so resposta 422. */
function parseRequest<S extends RouteSchemas>(schemas: S, req: Request): RouteInput<S> {
  const issues: { path: string; message: string; code: string }[] = [];
  const result: Record<string, unknown> = { body: undefined, query: undefined, params: undefined };

  for (const source of ['body', 'query', 'params'] as const) {
    const schema = schemas[source];
    if (!schema) continue;

    // O slug da igreja ja foi trocado pelo id em `req.churchId` (ver
    // `resolve-church.ts`). Nao da para o fazer no proprio `req.params`
    // porque o Express o reconstroi a cada camada a partir do URL, logo a
    // troca so se pode aplicar aqui, no momento em que os params sao lidos.
    const valor =
      source === 'params' && req.churchId !== undefined
        ? { ...req.params, churchId: req.churchId }
        : req[source];

    const parsed = schema.safeParse(valor);
    if (parsed.success) {
      result[source] = parsed.data;
      continue;
    }

    for (const issue of parsed.error.issues) {
      issues.push({
        path: [source, ...issue.path.map(String)].join('.'),
        message: issue.message,
        code: issue.code,
      });
    }
  }

  if (issues.length > 0) {
    throw validationError('Os dados enviados sao invalidos.', issues);
  }

  return result as unknown as RouteInput<S>;
}

export function route<S extends RouteSchemas>(
  schemas: S,
  handle: (input: RouteInput<S>, ctx: RouteContext) => Promise<RouteResult> | RouteResult,
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = parseRequest(schemas, req);
      const result = await handle(input, { req, res });

      if (result.headers) res.set(result.headers);
      if (result.status === 204) {
        res.status(204).end();
        return;
      }
      res.status(result.status).json(result.body);
    } catch (error) {
      // Um ZodError que escape (ex.: validacao de saida) continua a ser 422.
      next(error instanceof ZodError ? validationError(undefined, error.issues) : error);
    }
  };
}
