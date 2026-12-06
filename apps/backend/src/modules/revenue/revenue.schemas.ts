import { PAYMENT_METHODS } from '@igreja/shared';
import { z } from 'zod';
import { idSchema, paginatedSchema, paginationQuerySchema } from '../../http/schemas.js';

/**
 * Schemas do dinheiro.
 *
 * Duas regras atravessam tudo o que esta aqui:
 *   - valores sempre em CENTAVOS inteiros (nunca 12.50, sempre 1250);
 *   - percentagens em PONTOS BASE inteiros (70% = 7000), para nao haver
 *     arredondamentos a entrar na base de dados.
 */

export const REVENUE_SOURCES = [
  'DONATION',
  'PRODUCT',
  'DIGITAL',
  'EVENT_TICKET',
  'COURSE',
  'SPACE',
  'SERVICE',
] as const;

export const DONATION_PURPOSES = ['TITHE', 'OFFERING', 'CAMPAIGN'] as const;
export const BENEFICIARY_KINDS = ['CHURCH', 'ARTIST', 'MINISTRY', 'PARTNER', 'PLATFORM'] as const;

const centsSchema = z
  .number()
  .int('Os valores sao em centavos inteiros.')
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

const basisPointsSchema = z
  .number()
  .int('A percentagem e em pontos base inteiros: 70% = 7000.')
  .min(0)
  .max(10_000);

const phoneSchema = z.string().trim().min(6).max(20);

// ---------------------------------------------------------------- beneficiarios

export const beneficiarySchema = z
  .object({
    id: idSchema,
    kind: z.enum(BENEFICIARY_KINDS),
    name: z.string(),
    payoutPhone: z.string().nullable(),
    isChurchDefault: z.boolean(),
    active: z.boolean(),
  })
  .meta({ id: 'Beneficiary', description: 'Quem pode receber dinheiro da igreja.' });

export const createBeneficiarySchema = z
  .object({
    kind: z.enum(BENEFICIARY_KINDS),
    name: z.string().trim().min(2).max(120),
    payoutPhone: phoneSchema.optional(),
    userId: idSchema.optional(),
  })
  .meta({ id: 'CreateBeneficiaryInput' });

export const beneficiaryBalanceSchema = z
  .object({
    beneficiary: beneficiarySchema,
    creditedCents: z.number().int(),
    paidOutCents: z.number().int(),
    /** O que ainda esta por liquidar. */
    balanceCents: z.number().int(),
  })
  .meta({ id: 'BeneficiaryBalance' });

// -------------------------------------------------------------------- catalogo

export const splitRuleSchema = z
  .object({
    beneficiaryId: idSchema,
    beneficiaryName: z.string(),
    basisPoints: basisPointsSchema,
  })
  .meta({ id: 'SplitRule' });

/**
 * O que ainda da para comprar.
 *
 * Tres situacoes diferentes, e o frontend precisa de as distinguir:
 *   - artigo fisico   -> `remaining` sao unidades em stock
 *   - lugar limitado  -> `remaining` sao lugares por ocupar
 *   - sem limite      -> `remaining` e null (musica, curso online, doacao)
 */
export const availabilitySchema = z
  .object({
    kind: z.enum(['STOCK', 'SEATS', 'UNLIMITED']).meta({
      description: 'STOCK = unidades fisicas. SEATS = lotacao. UNLIMITED = sem limite.',
    }),
    /** Quantos faltam. Null quando nao ha limite. */
    remaining: z.number().int().nullable(),
    /** Total inicial: stock inicial ou lotacao da sala. */
    total: z.number().int().nullable(),
    /** Quantos ja foram levados (inclui inscricoes por pagar). */
    taken: z.number().int(),
    soldOut: z.boolean(),
    /** Maximo que uma pessoa pode levar de uma vez. */
    maxPerOrder: z.number().int(),
  })
  .meta({ id: 'Availability', description: 'O que ainda da para comprar deste artigo.' });

export const catalogItemSchema = z
  .object({
    id: idSchema,
    source: z.enum(REVENUE_SOURCES),
    slug: z.string(),
    name: z.string(),
    summary: z.string().nullable(),
    description: z.string().nullable(),
    imageUrl: z.string().nullable(),
    priceCents: z.number().int(),
    currency: z.string(),
    active: z.boolean(),
    startsAt: z.iso.datetime().nullable(),
    endsAt: z.iso.datetime().nullable(),
    location: z.string().nullable(),
    capacity: z.number().int().nullable(),
    requiresRegistration: z.boolean(),
    stock: z.number().int().nullable(),
    availability: availabilitySchema,
    splitRules: z.array(splitRuleSchema),
  })
  .meta({ id: 'CatalogItem', description: 'Tudo o que a igreja oferece, pago ou gratuito.' });

export const catalogItemParamSchema = z.object({
  churchId: idSchema,
  slug: z.string().min(1).max(80),
});

export const catalogItemListSchema = paginatedSchema(catalogItemSchema, 'CatalogItemList');

export const createCatalogItemSchema = z
  .object({
    source: z.enum(REVENUE_SOURCES),
    slug: z
      .string()
      .min(2)
      .max(80)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use letras minusculas, numeros e hifens.'),
    name: z.string().trim().min(2).max(160),
    summary: z.string().trim().max(400).optional(),
    priceCents: centsSchema.default(0),
    startsAt: z.iso.datetime().optional(),
    endsAt: z.iso.datetime().optional(),
    capacity: z.number().int().positive().optional(),
    requiresRegistration: z.boolean().default(false),
    stock: z.number().int().nonnegative().optional(),
    /**
     * Quem recebe o que. Se vier vazio, a receita vai toda para a igreja.
     * Quando vem preenchido, as partes tem de somar 10 000 pontos base.
     */
    splits: z
      .array(z.object({ beneficiaryId: idSchema, basisPoints: basisPointsSchema }))
      .max(20)
      .optional(),
  })
  .meta({ id: 'CreateCatalogItemInput' });

// ------------------------------------------------------------------ encomendas

export const orderItemSplitSchema = z
  .object({
    beneficiaryId: idSchema,
    beneficiaryName: z.string(),
    basisPoints: basisPointsSchema,
    amountCents: z.number().int(),
  })
  .meta({ id: 'OrderItemSplit' });

export const orderItemSchema = z
  .object({
    id: idSchema,
    description: z.string(),
    quantity: z.number().int(),
    unitPriceCents: z.number().int(),
    totalCents: z.number().int(),
    donationPurpose: z.enum(DONATION_PURPOSES).nullable(),
    campaignId: idSchema.nullable(),
    splits: z.array(orderItemSplitSchema),
  })
  .meta({ id: 'OrderItem' });

export const orderSchema = z
  .object({
    id: idSchema,
    reference: z.string(),
    source: z.enum(REVENUE_SOURCES),
    status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'REFUNDED']),
    totalCents: z.number().int(),
    currency: z.string(),
    buyerName: z.string().nullable(),
    buyerPhone: z.string().nullable(),
    confirmedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    items: z.array(orderItemSchema),
    payment: z
      .object({
        id: idSchema,
        method: z.enum(PAYMENT_METHODS),
        status: z.enum(['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED']),
        amountCents: z.number().int(),
        providerRef: z.string().nullable(),
        paidAt: z.iso.datetime().nullable(),
      })
      .nullable(),
  })
  .meta({ id: 'Order', description: 'Uma entrada de dinheiro: doacao, compra ou bilhete.' });

export const orderListSchema = paginatedSchema(orderSchema, 'OrderList');

/** Linha de uma encomenda: ou aponta para o catalogo, ou e uma doacao livre. */
const orderLineSchema = z.union([
  z.object({
    catalogItemId: idSchema,
    quantity: z.number().int().positive().max(999).default(1),
  }),
  z.object({
    donation: z.object({
      purpose: z.enum(DONATION_PURPOSES),
      amountCents: centsSchema.refine((value) => value > 0, 'A doacao tem de ser maior que zero.'),
      campaignId: idSchema.optional(),
    }),
  }),
]);

export const createOrderSchema = z
  .object({
    lines: z.array(orderLineSchema).min(1).max(50),
    method: z.enum(PAYMENT_METHODS).optional(),
    /**
     * Nome e telefone de quem leva. Numa doacao anonima sao o unico contacto;
     * com sessao aberta servem so para o recibo -- a identidade vem do token.
     *
     * NAO ha `buyerUserId` aqui de proposito: se o cliente o pudesse enviar,
     * podia declarar que a doacao foi de outra pessoa qualquer.
     */
    buyerName: z.string().trim().max(120).optional(),
    buyerPhone: phoneSchema.optional(),
    note: z.string().trim().max(400).optional(),
  })
  .meta({ id: 'CreateOrderInput' });

export const confirmPaymentSchema = z
  .object({
    /**
     * Identificador do lado de quem pagou: o codigo da confirmacao M-Pesa ou o
     * numero do comprovativo. E ele que torna a confirmacao idempotente -- se
     * o mesmo chegar duas vezes, o dinheiro so e creditado uma.
     */
    providerRef: z.string().trim().min(3).max(120),
    paidAt: z.iso.datetime().optional(),
    note: z.string().trim().max(240).optional(),
  })
  .meta({ id: 'ConfirmPaymentInput' });

export const listOrdersQuerySchema = paginationQuerySchema.extend({
  source: z.enum(REVENUE_SOURCES).optional(),
  status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'REFUNDED']).optional(),
});

// ------------------------------------------------------------------- checkout

/** Os metodos que passam pela gateway. BANK_TRANSFER e CASH sao manuais. */
export const GATEWAY_METHODS = ['MPESA', 'EMOLA', 'MKESH', 'CARD'] as const;

export const startCheckoutSchema = z
  .object({
    method: z.enum(GATEWAY_METHODS).meta({
      description: 'Carteira movel ou cartao. O cartao devolve um checkoutUrl.',
    }),
    /**
     * Quem paga. Obrigatorio nas carteiras moveis; ignorado no cartao, onde o
     * numero nunca passa por nos. Se vier vazio usa-se o telefone da encomenda.
     */
    payerPhone: phoneSchema.optional(),
    customerEmail: z.email().optional(),
    /** Para onde devolver o comprador depois da pagina de cartao. */
    returnUrl: z.url().optional(),
  })
  .meta({ id: 'StartCheckoutInput' });

export const checkoutSchema = z
  .object({
    paymentId: idSchema,
    orderId: idSchema,
    orderReference: z.string(),
    /** Estado na gateway: paid | pending | failed. */
    status: z.enum(['paid', 'pending', 'failed']),
    method: z.enum(GATEWAY_METHODS),
    amountCents: z.number().int(),
    /** Pagina segura do NetShop (so em cartao). */
    checkoutUrl: z.string().nullable(),
    /** true quando a razao ja foi creditada nesta chamada ou antes. */
    settled: z.boolean(),
    /** Frase pronta a mostrar a quem esta a pagar. */
    message: z.string(),
    failureReason: z.string().nullable(),
  })
  .meta({ id: 'Checkout', description: 'Resultado de iniciar um pagamento na gateway.' });

/**
 * Resumo PUBLICO de uma encomenda, pelo seu id.
 *
 * Existe por causa das doacoes anonimas: quem doa sem conta nao e dono de
 * nada, logo `GET /orders/:id` responde-lhe 404 -- e mesmo assim precisa de
 * ver quanto vai pagar e se o pagamento passou.
 *
 * So leva o que nao identifica ninguem. Nome, telefone e nota ficam de fora:
 * o id e dificil de adivinhar, mas "dificil de adivinhar" nao e o mesmo que
 * "autenticado", e os dados de quem contribui nao andam atras disso.
 */
export const orderSummarySchema = z
  .object({
    id: idSchema,
    reference: z.string(),
    source: z.enum(REVENUE_SOURCES),
    status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'REFUNDED']),
    totalCents: z.number().int(),
    currency: z.string(),
    createdAt: z.iso.datetime(),
    /** Descricao e quantidade de cada linha. Sem precos por beneficiario. */
    items: z.array(
      z.object({
        description: z.string(),
        quantity: z.number().int(),
        totalCents: z.number().int(),
      }),
    ),
    payment: z
      .object({
        status: z.enum(['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED']),
        amountCents: z.number().int(),
        paidAt: z.iso.datetime().nullable(),
      })
      .nullable(),
  })
  .meta({ id: 'OrderSummary', description: 'O essencial de uma encomenda, sem dados pessoais.' });

export const paymentStateSchema = z
  .object({
    paymentId: idSchema,
    orderId: idSchema,
    orderStatus: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'REFUNDED']),
    status: z.enum(['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED']),
    amountCents: z.number().int(),
    providerRef: z.string().nullable(),
    paidAt: z.iso.datetime().nullable(),
    failureReason: z.string().nullable(),
    message: z.string(),
  })
  .meta({ id: 'PaymentState', description: 'Estado actual de um pagamento, reconciliado.' });

// ------------------------------------------------------------------- payouts

export const PAYOUT_METHODS_DTO = ['MPESA', 'EMOLA'] as const;

export const payoutSchema = z
  .object({
    id: idSchema,
    reference: z.string(),
    beneficiaryId: idSchema,
    beneficiaryName: z.string(),
    status: z.enum(['PENDING', 'PAID', 'FAILED']),
    amountCents: z.number().int(),
    method: z.enum(PAYMENT_METHODS),
    destination: z.string().nullable(),
    note: z.string().nullable(),
    paidAt: z.iso.datetime().nullable(),
    failureReason: z.string().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Payout', description: 'Liquidacao do saldo de um beneficiario.' });

export const payoutListSchema = paginatedSchema(payoutSchema, 'PayoutList');

export const createPayoutSchema = z
  .object({
    beneficiaryId: idSchema,
    /**
     * Quanto liquidar. Nunca pode passar o saldo: o servico soma a razao antes
     * de enviar, e recusa se nao houver. Omitido, liquida o saldo todo.
     */
    amountCents: centsSchema.refine((value) => value > 0, 'O valor tem de ser maior que zero.')
      .optional(),
    method: z.enum(PAYOUT_METHODS_DTO).default('MPESA'),
    /** Numero de destino. Por defeito usa o do beneficiario. */
    destination: phoneSchema.optional(),
    note: z.string().trim().max(240).optional(),
  })
  .meta({ id: 'CreatePayoutInput' });

export const listPayoutsQuerySchema = paginationQuerySchema.extend({
  beneficiaryId: idSchema.optional(),
  status: z.enum(['PENDING', 'PAID', 'FAILED']).optional(),
});

export const payoutParamSchema = z.object({ churchId: idSchema, payoutId: idSchema });

// ---------------------------------------------------------------- gateway

export const gatewayHealthSchema = z
  .object({
    configured: z.boolean(),
    reachable: z.boolean(),
    /** false = a Base URL configurada no backend esta errada. */
    canonicalHost: z.boolean().nullable(),
    baseUrl: z.string(),
    message: z.string(),
  })
  .meta({ id: 'GatewayHealth', description: 'Estado da ligacao ao NetShop.' });

// ------------------------------------------------------------------ relatorio

export const revenueSummarySchema = z
  .object({
    confirmedTotalCents: z.number().int(),
    pendingTotalCents: z.number().int(),
    bySource: z.array(
      z.object({
        source: z.enum(REVENUE_SOURCES),
        totalCents: z.number().int(),
        orderCount: z.number().int(),
      }),
    ),
    /** Quanto foi creditado a cada beneficiario no periodo. */
    byBeneficiary: z.array(
      z.object({
        beneficiaryId: idSchema,
        beneficiaryName: z.string(),
        kind: z.enum(BENEFICIARY_KINDS),
        creditedCents: z.number().int(),
      }),
    ),
  })
  .meta({ id: 'RevenueSummary', description: 'As contas a vista: de onde veio e para quem foi.' });

export const churchScopedParamSchema = z.object({ churchId: idSchema });
export const orderParamSchema = z.object({ churchId: idSchema, orderId: idSchema });
export const beneficiaryParamSchema = z.object({ churchId: idSchema, beneficiaryId: idSchema });

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CreateCatalogItemInput = z.infer<typeof createCatalogItemSchema>;
export type CreateBeneficiaryInput = z.infer<typeof createBeneficiarySchema>;
export type ConfirmPaymentInput = z.infer<typeof confirmPaymentSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
export type OrderDto = z.infer<typeof orderSchema>;
export type CatalogItemDto = z.infer<typeof catalogItemSchema>;
export type Availability = z.infer<typeof availabilitySchema>;
export type StartCheckoutInput = z.infer<typeof startCheckoutSchema>;
export type CheckoutDto = z.infer<typeof checkoutSchema>;
export type PaymentStateDto = z.infer<typeof paymentStateSchema>;
export type OrderSummaryDto = z.infer<typeof orderSummarySchema>;
export type CreatePayoutInput = z.infer<typeof createPayoutSchema>;
export type PayoutDto = z.infer<typeof payoutSchema>;
export type ListPayoutsQuery = z.infer<typeof listPayoutsQuerySchema>;
export type GatewayHealthDto = z.infer<typeof gatewayHealthSchema>;
