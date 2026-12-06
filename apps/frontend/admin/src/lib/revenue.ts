import 'server-only';

/**
 * Leitura do dinheiro: encomendas, catalogo, beneficiarios e liquidacoes.
 *
 * Nada disto tem cache. Um saldo com um minuto de atraso leva alguem a
 * liquidar dinheiro que ja saiu, e um stock velho leva a vender o que ja nao
 * existe -- as duas coisas custam mais do que uma consulta extra.
 */
import { api, ApiError } from './api';
import { churchPath } from './church';
import type {
  Beneficiary,
  BeneficiaryBalance,
  CatalogItem,
  GatewayHealth,
  Order,
  OrderStatus,
  Paginated,
  Payout,
  PayoutStatus,
  RevenueSource,
  RevenueSummary,
} from './types';

/** Monta uma query string ignorando os filtros que nao foram escolhidos. */
function query(params: Record<string, string | number | boolean | undefined>): string {
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params)) {
    if (valor !== undefined && valor !== '') busca.set(chave, String(valor));
  }
  const texto = busca.toString();
  return texto ? `?${texto}` : '';
}

// -------------------------------------------------------------- encomendas

export interface OrderFilters {
  page?: number;
  pageSize?: number;
  source?: RevenueSource;
  status?: OrderStatus;
}

export function listOrders(filters: OrderFilters = {}): Promise<Paginated<Order>> {
  return api<Paginated<Order>>(`${churchPath}/orders${query({ ...filters })}`);
}

export function getOrder(orderId: string): Promise<Order> {
  return api<Order>(`${churchPath}/orders/${orderId}`);
}

// ---------------------------------------------------------------- catalogo

export interface CatalogFilters {
  page?: number;
  pageSize?: number;
  source?: RevenueSource;
  active?: boolean;
}

export function listCatalog(filters: CatalogFilters = {}): Promise<Paginated<CatalogItem>> {
  return api<Paginated<CatalogItem>>(`${churchPath}/catalog${query({ ...filters })}`);
}

// ------------------------------------------------------------ beneficiarios

export function listBeneficiaries(): Promise<Beneficiary[]> {
  return api<Beneficiary[]>(`${churchPath}/beneficiaries`);
}

export function getBeneficiaryBalance(beneficiaryId: string): Promise<BeneficiaryBalance> {
  return api<BeneficiaryBalance>(`${churchPath}/beneficiaries/${beneficiaryId}/balance`);
}

/**
 * Saldo de cada beneficiario, numa lista so.
 *
 * O backend nao tem uma rota que devolva todos os saldos de uma vez, por isso
 * sao N chamadas em paralelo. E aceitavel porque N e o numero de
 * beneficiarios de uma igreja -- uma mao cheia, nao milhares. Se um dia
 * crescer, a rota que falta e `GET /beneficiaries/balances`.
 *
 * `allSettled` e nao `all`: um beneficiario cujo saldo falhe nao pode esconder
 * os outros. Quem falhar aparece sem numero, e nao desaparece da lista.
 */
export async function listBalances(): Promise<
  { beneficiary: Beneficiary; balance: BeneficiaryBalance | null }[]
> {
  const beneficiarios = await listBeneficiaries();

  const saldos = await Promise.allSettled(beneficiarios.map((b) => getBeneficiaryBalance(b.id)));

  return beneficiarios.map((beneficiary, indice) => {
    const resultado = saldos[indice];
    return {
      beneficiary,
      balance: resultado?.status === 'fulfilled' ? resultado.value : null,
    };
  });
}

// -------------------------------------------------------------- liquidacoes

export interface PayoutFilters {
  page?: number;
  pageSize?: number;
  beneficiaryId?: string;
  status?: PayoutStatus;
}

export function listPayouts(filters: PayoutFilters = {}): Promise<Paginated<Payout>> {
  return api<Paginated<Payout>>(`${churchPath}/payouts${query({ ...filters })}`);
}

// ---------------------------------------------------------------- relatorio

export function getRevenueSummary(): Promise<RevenueSummary> {
  return api<RevenueSummary>(`${churchPath}/revenue/summary`);
}

/**
 * Estado da ligacao ao NetShop.
 *
 * Engole a falha de proposito: isto e um diagnostico, nao um numero do
 * negocio. Se a gateway nao responder, o dashboard tem de continuar a mostrar
 * as contas da igreja -- e a propria ausencia de resposta e a informacao que
 * interessa, mostrada como "nao foi possivel contactar".
 */
export async function gatewayHealthSafe(): Promise<GatewayHealth | null> {
  try {
    return await api<GatewayHealth>('/v1/integrations/netshop/health');
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}
