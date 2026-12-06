'use server';

/**
 * As accoes que mexem em dinheiro.
 *
 * Tres regras atravessam o ficheiro:
 *
 * 1. NADA aqui decide se a pessoa pode. Quem decide e o backend, que exige
 *    TREASURER em todas estas rotas. O `requireSession()` que ja correu no
 *    layout serve para a pessoa nao chegar ao formulario, nao para a autorizar.
 *
 * 2. Os valores sao lidos em meticais e convertidos para centavos aqui
 *    (`parseMoney`). Quem preenche escreve "1.500,00" porque e assim que se
 *    escreve dinheiro; a API so aceita 150000. Pedir centavos no formulario
 *    seria pedir a alguem que faca a conta de cabeca -- e mais cedo ou mais
 *    tarde alguem engana-se por um factor de cem, a favor ou contra.
 *
 * 3. Cada accao faz `revalidatePath` do que mudou. Sem isso a lista fica a
 *    mostrar o estado anterior e a pessoa repete a operacao.
 */
import { revalidatePath } from 'next/cache';
import { parseMoney } from '@igreja/shared';
import { api, errorMessage, fieldErrors } from '@/lib/api';
import { churchPath } from '@/lib/church';
import type { Beneficiary, CatalogItem, Order, Payout, RevenueSource } from '@/lib/types';
import { readBool, readInt, readText } from '@/lib/utils';

/** Estado devolvido a um formulario pelo `useActionState`. */
export interface FormState {
  error?: string;
  success?: string;
  /** Erros por campo, para marcar o input certo. */
  fields?: Record<string, string>;
}

function falha(error: unknown, fallback: string): FormState {
  const fields = fieldErrors(error);
  return { error: errorMessage(error, fallback), ...(fields ? { fields } : {}) };
}

// -------------------------------------------------------- confirmar a mao

/**
 * Confirma um pagamento que entrou fora da gateway.
 *
 * E o caminho para o numerario, a transferencia bancaria e para quando a
 * gateway falha mas o dinheiro chegou. O `providerRef` -- o codigo da
 * confirmacao M-Pesa ou o numero do comprovativo -- e obrigatorio e e o que
 * torna a operacao idempotente no backend: se a mesma referencia chegar duas
 * vezes, o dinheiro so e creditado uma.
 */
export async function confirmPaymentAction(_state: FormState, form: FormData): Promise<FormState> {
  const orderId = readText(form, 'orderId');
  const providerRef = readText(form, 'providerRef');
  const note = readText(form, 'note');

  if (!orderId) return { error: 'Encomenda em falta.' };
  if (providerRef.length < 3) {
    return {
      error: 'Escreva a referencia do pagamento.',
      fields: { providerRef: 'O codigo da confirmacao ou o numero do comprovativo.' },
    };
  }

  try {
    await api<Order>(`${churchPath}/orders/${orderId}/confirm`, {
      method: 'POST',
      body: { providerRef, ...(note ? { note } : {}) },
    });
  } catch (error) {
    return falha(error, 'Nao foi possivel confirmar o pagamento.');
  }

  revalidatePath(`/encomendas/${orderId}`);
  revalidatePath('/encomendas');
  revalidatePath('/');
  return { success: 'Pagamento confirmado e receita creditada.' };
}

// ---------------------------------------------------------------- catalogo

const FONTES: RevenueSource[] = [
  'DONATION',
  'PRODUCT',
  'DIGITAL',
  'EVENT_TICKET',
  'COURSE',
  'SPACE',
  'SERVICE',
];

export async function createCatalogItemAction(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const source = readText(form, 'source') as RevenueSource;
  const name = readText(form, 'name');
  const slug = readText(form, 'slug');
  const summary = readText(form, 'summary');
  const preco = readText(form, 'price');
  const stock = readInt(form, 'stock');
  const capacity = readInt(form, 'capacity');
  const startsAt = readText(form, 'startsAt');
  const endsAt = readText(form, 'endsAt');

  if (!FONTES.includes(source)) return { error: 'Escolha o tipo de artigo.' };
  if (!name || !slug) return { error: 'O nome e o endereco sao obrigatorios.' };

  const priceCents = preco === '' ? 0 : parseMoney(preco);
  if (priceCents === null || priceCents < 0) {
    return { error: 'Preco invalido.', fields: { price: 'Escreva um valor como 1.500,00.' } };
  }

  try {
    await api<CatalogItem>(`${churchPath}/catalog`, {
      method: 'POST',
      body: {
        source,
        slug,
        name,
        priceCents,
        requiresRegistration: readBool(form, 'requiresRegistration'),
        ...(summary ? { summary } : {}),
        ...(stock !== null ? { stock } : {}),
        ...(capacity !== null ? { capacity } : {}),
        /*
         * O <input type="datetime-local"> da "2026-12-25T19:00" sem fuso. A
         * API quer ISO completo. Interpretado como hora de Maputo, que e a
         * hora a que o culto comeca -- nao a do relogio de quem preenche, que
         * pode estar noutro pais a carregar o calendario do ano.
         */
        ...(startsAt ? { startsAt: `${startsAt}:00+02:00` } : {}),
        ...(endsAt ? { endsAt: `${endsAt}:00+02:00` } : {}),
      },
    });
  } catch (error) {
    return falha(error, 'Nao foi possivel criar o artigo.');
  }

  revalidatePath('/catalogo');
  return { success: `"${name}" criado.` };
}

// ------------------------------------------------------------ beneficiarios

export async function createBeneficiaryAction(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const kind = readText(form, 'kind');
  const name = readText(form, 'name');
  const payoutPhone = readText(form, 'payoutPhone');

  if (!name) return { error: 'Escreva o nome do beneficiario.' };

  try {
    await api<Beneficiary>(`${churchPath}/beneficiaries`, {
      method: 'POST',
      body: { kind, name, ...(payoutPhone ? { payoutPhone } : {}) },
    });
  } catch (error) {
    return falha(error, 'Nao foi possivel criar o beneficiario.');
  }

  revalidatePath('/beneficiarios');
  revalidatePath('/liquidacoes');
  return { success: `"${name}" pode agora receber.` };
}

// -------------------------------------------------------------- liquidacoes

/**
 * Paga a um beneficiario o que lhe e devido.
 *
 * Valor vazio = liquidar o saldo todo, que e o caso normal. O backend soma a
 * razao antes de enviar e recusa se nao houver saldo -- por isso nao se repete
 * essa conta aqui: duas validacoes do mesmo numero, uma delas sobre dados que
 * podem ter mudado entre o render e o clique, so dao respostas diferentes.
 */
export async function createPayoutAction(_state: FormState, form: FormData): Promise<FormState> {
  const beneficiaryId = readText(form, 'beneficiaryId');
  const method = readText(form, 'method') || 'MPESA';
  const destination = readText(form, 'destination');
  const note = readText(form, 'note');
  const valor = readText(form, 'amount');

  if (!beneficiaryId) return { error: 'Escolha a quem liquidar.' };

  let amountCents: number | undefined;
  if (valor !== '') {
    const centavos = parseMoney(valor);
    if (centavos === null || centavos <= 0) {
      return { error: 'Valor invalido.', fields: { amount: 'Escreva um valor como 1.500,00.' } };
    }
    amountCents = centavos;
  }

  try {
    await api<Payout>(`${churchPath}/payouts`, {
      method: 'POST',
      body: {
        beneficiaryId,
        method,
        ...(amountCents !== undefined ? { amountCents } : {}),
        ...(destination ? { destination } : {}),
        ...(note ? { note } : {}),
      },
    });
  } catch (error) {
    return falha(error, 'Nao foi possivel enviar a liquidacao.');
  }

  revalidatePath('/liquidacoes');
  revalidatePath('/beneficiarios');
  revalidatePath('/');
  return { success: 'Liquidacao enviada.' };
}
