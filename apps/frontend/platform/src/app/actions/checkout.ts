'use server';

/**
 * Comprar, inscrever-se, doar e pagar.
 *
 * Todo o dinheiro passa por aqui. Duas regras que estas accoes respeitam e que
 * vale a pena deixar escritas:
 *
 *  1. O PRECO NUNCA VEM DO FORMULARIO. So vai o que se quer e quantos; o valor
 *     e o do catalogo, decidido pelo backend. Um campo de preco escondido num
 *     formulario e editavel por quem quiser.
 *  2. A CONFIRMACAO NUNCA VEM DO BROWSER. O ecra consulta o estado, mas quem
 *     decide que um pagamento esta pago e a gateway, pelo webhook ou pela
 *     consulta directa.
 */
import { redirect } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { getCurrentUser } from '@/lib/session';
import type { Checkout, DonationPurpose, GatewayMethod, Order, PaymentState } from '@/lib/types';

const CHURCH = process.env.NEXT_PUBLIC_CHURCH_SLUG ?? 'ner';

export interface CheckoutState {
  error?: string;
  fields?: Record<string, string>;
}

function readText(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value.trim() : '';
}

function readInt(form: FormData, field: string, fallback: number): number {
  const value = Number(readText(form, field));
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

/**
 * "1.500,00" ou "1500,50" -> 150000 centavos.
 *
 * Em portugues o ponto e separador de milhares e a virgula e decimal -- ao
 * contrario do ingles. Ler "1.500" como 1,5 MT em vez de 1500 MT seria errar
 * por mil vezes, por isso le-se explicitamente e nao com `parseFloat`.
 */
export async function parseAmountToCents(input: string): Promise<number | null> {
  const limpo = input
    .replace(/[\s  ]/g, '')
    .replace(/mt|mzn/gi, '')
    .replace(/\./g, '')
    .replace(',', '.');

  if (limpo === '' || !/^\d+(\.\d{1,2})?$/.test(limpo)) return null;
  return Math.round(Number(limpo) * 100);
}

// ----------------------------------------------------------- comprar / inscrever

/**
 * Cria a encomenda de um artigo do catalogo e segue para o pagamento.
 *
 * Exige conta -- o backend recusa de qualquer forma, mas verificar aqui deixa
 * mandar a pessoa para o ecra de entrada com o caminho de volta, em vez de lhe
 * mostrar um erro.
 */
export async function buyItemAction(_state: CheckoutState, form: FormData): Promise<CheckoutState> {
  const catalogItemId = readText(form, 'catalogItemId');
  const slug = readText(form, 'slug');
  const quantity = readInt(form, 'quantity', 1);
  const note = readText(form, 'note');

  if (!catalogItemId) return { error: 'Artigo nao identificado.' };

  const user = await getCurrentUser();
  if (!user) {
    const destino = readText(form, 'returnTo') || `/loja/${slug}`;
    redirect(`/entrar?redirect=${encodeURIComponent(destino)}`);
  }

  let order: Order;
  try {
    order = await api<Order>(`/v1/churches/${CHURCH}/orders`, {
      method: 'POST',
      body: {
        lines: [{ catalogItemId, quantity }],
        buyerName: user.name,
        ...(user.phone ? { buyerPhone: user.phone } : {}),
        ...(note ? { note } : {}),
      },
    });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    return { error: 'Nao foi possivel criar a encomenda. Tente outra vez.' };
  }

  // Encontro gratuito: nasce confirmado, nao ha nada a pagar.
  redirect(`/pagamento/${order.id}`);
}

// ------------------------------------------------------------------- doar

/**
 * Doacao ou dizimo.
 *
 * Com sessao aberta fica ligada a pessoa e a tesouraria sabe de quem veio.
 * Sem sessao fica ANONIMA -- e nao ha forma de a recuperar depois, porque nao
 * tem dono. O ecra diz isto antes de a pessoa carregar no botao.
 */
export async function donateAction(_state: CheckoutState, form: FormData): Promise<CheckoutState> {
  const purpose = readText(form, 'purpose') as DonationPurpose;
  const rawAmount = readText(form, 'amount');
  const name = readText(form, 'name');
  const phone = readText(form, 'phone');

  if (!['TITHE', 'OFFERING', 'CAMPAIGN'].includes(purpose)) {
    return { error: 'Escolha o tipo de contribuicao.' };
  }

  const amountCents = await parseAmountToCents(rawAmount);
  if (amountCents === null || amountCents <= 0) {
    return { error: 'Escreva um valor valido.', fields: { amount: 'Por exemplo: 500' } };
  }
  // O minimo das carteiras moveis e 10 MT; o NetShop cobra em meticais
  // inteiros, por isso tambem nao passam centavos.
  if (amountCents < 1000) {
    return { error: 'O valor minimo e 10 MT.', fields: { amount: 'Minimo 10 MT.' } };
  }
  if (amountCents % 100 !== 0) {
    return {
      error: 'Use um valor em meticais inteiros, sem centavos.',
      fields: { amount: 'Sem centavos.' },
    };
  }

  const user = await getCurrentUser();

  let order: Order;
  try {
    order = await api<Order>(`/v1/churches/${CHURCH}/orders`, {
      method: 'POST',
      body: {
        lines: [{ donation: { purpose, amountCents } }],
        // Com sessao, o nome vem da conta; sem sessao, do que a pessoa
        // escrever -- e pode nao escrever nada.
        ...((user?.name ?? name) ? { buyerName: user?.name ?? name } : {}),
        ...((user?.phone ?? phone) ? { buyerPhone: user?.phone ?? phone } : {}),
      },
    });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    return { error: 'Nao foi possivel registar a contribuicao. Tente outra vez.' };
  }

  redirect(`/pagamento/${order.id}`);
}

// ---------------------------------------------------------------- pagar

export interface PaymentResult extends CheckoutState {
  checkout?: Checkout;
}

export async function startCheckoutAction(
  _state: PaymentResult,
  form: FormData,
): Promise<PaymentResult> {
  const orderId = readText(form, 'orderId');
  const method = readText(form, 'method') as GatewayMethod;
  const payerPhone = readText(form, 'payerPhone');

  if (!orderId) return { error: 'Encomenda nao identificada.' };
  if (!['MPESA', 'EMOLA', 'MKESH', 'CARD'].includes(method)) {
    return { error: 'Escolha como quer pagar.' };
  }
  if (method !== 'CARD' && !payerPhone) {
    return {
      error: 'Escreva o numero que vai pagar.',
      fields: { payerPhone: 'Obrigatorio nas carteiras moveis.' },
    };
  }

  try {
    const checkout = await api<Checkout>(`/v1/churches/${CHURCH}/orders/${orderId}/checkout`, {
      method: 'POST',
      body: { method, ...(method === 'CARD' ? {} : { payerPhone }) },
    });

    return { checkout };
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: error.message };
    }
    return { error: 'Nao foi possivel contactar a gateway. Tente outra vez.' };
  }
}

/**
 * Consulta o estado do pagamento. Chamado em ciclo pelo ecra enquanto o
 * cliente marca o PIN no telemovel.
 *
 * Nao leva token: o id da encomenda e um cuid e a resposta nao tem nome nem
 * telefone -- e assim que quem doou sem conta consegue acompanhar.
 */
export async function checkPaymentAction(orderId: string): Promise<PaymentState | null> {
  try {
    return await api<PaymentState>(`/v1/churches/${CHURCH}/orders/${orderId}/payment`);
  } catch {
    // Uma falha de rede a meio do ciclo nao deve partir o ecra: devolve null
    // e o componente tenta outra vez na proxima passagem.
    return null;
  }
}
