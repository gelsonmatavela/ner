/**
 * Validacao das variaveis de ambiente no arranque (fase 0 do guia).
 *
 * Se faltar ou estiver errada alguma variavel, o processo morre AQUI, com uma
 * mensagem legivel -- nunca a meio de um pedido em producao.
 */
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv({ quiet: true });

/** "a,b , c" -> ["a", "b", "c"] */
const csv = (fallback: string) =>
  z
    .string()
    .default(fallback)
    .transform((value) =>
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    );

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3333),
    HOST: z.string().default('0.0.0.0'),

    APP_NAME: z.string().default('Igreja Sustentavel API'),
    API_URL: z.url().default('http://localhost:3333'),
    WEB_URL: z.url().default('http://localhost:3000'),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL e obrigatorio'),
    REDIS_URL: z.string().optional(),

    // Usados a partir da fase 2 (auth). Em producao nao ha valor por defeito.
    JWT_ACCESS_SECRET: z.string().min(32).optional(),
    JWT_REFRESH_SECRET: z.string().min(32).optional(),
    JWT_ACCESS_TTL: z.string().default('15m'),
    JWT_REFRESH_TTL: z.string().default('30d'),

    CORS_ORIGINS: csv('http://localhost:3000,http://localhost:3001'),

    LOG_LEVEL: z
      .enum(['silent', 'fatal', 'error', 'warn', 'info', 'debug', 'trace'])
      .default('info'),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),

    SWAGGER_ENABLED: z
      .string()
      .optional()
      .transform((value) => value !== 'false'),

    // ---------------------------------------------------------------- NetShop
    // Gateway mocambicana: M-Pesa, e-Mola, mKesh e Visa/Mastercard.
    // NAO existe ambiente de testes -- a API e 100% LIVE. Qualquer chamada
    // feita em desenvolvimento com chaves reais move dinheiro real.
    NETSHOP_BASE_URL: z.url().default('https://www.netshop.co.mz/api/v1'),
    NETSHOP_API_KEY: z.string().min(1).optional(),
    /** Identificador de 6 digitos do merchant (header X-Wallet-ID). */
    NETSHOP_WALLET_ID: z
      .string()
      .regex(/^\d{4,10}$/, 'NETSHOP_WALLET_ID e o numero do merchant, so digitos')
      .optional(),
    NETSHOP_WEBHOOK_SECRET: z.string().min(1).optional(),
    /**
     * Unidade do campo `amount` da gateway. A documentacao nao a declara; a
     * tabela de minimos ("M-Pesa: 10 MT") so fecha se for o metical inteiro.
     * Se o NetShop confirmar que espera centavos, mude para `cent` -- nao ha
     * mais nenhum sitio no codigo a corrigir.
     */
    NETSHOP_AMOUNT_UNIT: z.enum(['metical', 'cent']).default('metical'),
    NETSHOP_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
    /** Para onde o NetShop devolve o cliente depois do checkout de cartao. */
    NETSHOP_RETURN_URL: z.url().optional(),
  })
  .superRefine((env, ctx) => {
    // As tres credenciais andam juntas: meia configuracao so falha mais tarde,
    // ja com um cliente a espera de pagar.
    const netshop = ['NETSHOP_API_KEY', 'NETSHOP_WALLET_ID', 'NETSHOP_WEBHOOK_SECRET'] as const;
    const preenchidas = netshop.filter((key) => env[key]);
    if (preenchidas.length > 0 && preenchidas.length < netshop.length) {
      for (const key of netshop.filter((item) => !env[item])) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} e obrigatorio quando o NetShop esta configurado`,
        });
      }
    }

    if (env.NODE_ENV !== 'production') return;
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const) {
      if (!env[key]) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} e obrigatorio em producao (minimo 32 caracteres)`,
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const lines = parsed.error.issues.map(
      (issue) => `  - ${issue.path.join('.') || '(raiz)'}: ${issue.message}`,
    );
    // Antes do logger existir: escrever directamente no stderr e sair.
    process.stderr.write(
      `\nConfiguracao invalida. Corrija o ficheiro .env:\n${lines.join('\n')}\n\n`,
    );
    process.exit(1);
  }

  return parsed.data;
}

export const env = loadEnv();

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
export const isDevelopment = env.NODE_ENV === 'development';
