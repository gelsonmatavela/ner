'use client';

import { useActionState, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatMoney } from '@igreja/shared';
import {
  checkPaymentAction,
  startCheckoutAction,
  type PaymentResult,
} from '@/app/actions/checkout';
import { SubmitButton } from '@/components/forms/submit-button';
import { Button, LinkButton } from '@/components/ui/button';
import { ChoiceCard, Field, TextField } from '@/components/ui/field';
import type { Checkout, GatewayMethod } from '@/lib/types';

/**
 * O ecra de pagamento, do inicio ao fim.
 *
 * Quatro estados, e so quatro:
 *
 *   escolher  -> metodo e numero
 *   a-esperar -> o pedido saiu, o cliente esta a marcar o PIN
 *   pago      -> a gateway confirmou
 *   falhou    -> a gateway recusou
 *
 * O estado NUNCA e decidido aqui. Este componente pergunta ao servidor, que
 * pergunta a gateway. Um ecra que decidisse sozinho que o pagamento correu bem
 * seria um ecra que se pode enganar a favor de quem nao pagou.
 */

/** De quanto em quanto tempo se pergunta. */
const INTERVALO_MS = 4000;
/** Ao fim de dois minutos deixa de perguntar sozinho e passa a botao. */
const MAXIMO_TENTATIVAS = 30;

type Fase = 'escolher' | 'a-esperar' | 'pago' | 'falhou';

interface Resultado {
  fase: Fase;
  mensagem: string | null;
}

/**
 * O que a resposta do servidor, por si so, diz sobre a fase.
 *
 * E uma funcao pura de proposito: a mesma resposta da sempre o mesmo ecra. A
 * fase nao e guardada a partir daqui -- le-se a cada render. Copia-la para
 * estado dentro de um efeito obrigava o ecra a desenhar-se duas vezes por cada
 * resposta, a primeira ainda na fase velha.
 */
function faseDoCheckout(checkout: Checkout | undefined): Resultado {
  if (!checkout) return { fase: 'escolher', mensagem: null };

  if (checkout.status === 'paid') return { fase: 'pago', mensagem: checkout.message };

  if (checkout.status === 'failed') {
    return { fase: 'falhou', mensagem: checkout.failureReason ?? checkout.message };
  }

  // Pendente, com ou sem URL de cartao: fica a espera. Quando ha URL, o browser
  // ainda sai daqui para o NetShop, mas ate sair e isto que se mostra.
  return { fase: 'a-esperar', mensagem: checkout.message };
}

interface PaymentFlowProps {
  orderId: string;
  reference: string;
  amountCents: number;
  currency: string;
  /** Telemovel da conta, se houver. Poupa escrever. */
  defaultPhone: string | null;
  /** Doacao ou compra: muda a frase do fim. */
  isDonation: boolean;
}

const ESTADO_INICIAL: PaymentResult = {};

const METODOS: { value: GatewayMethod; icon: typeof Smartphone }[] = [
  { value: 'MPESA', icon: Smartphone },
  { value: 'EMOLA', icon: Smartphone },
  { value: 'MKESH', icon: Smartphone },
  { value: 'CARD', icon: CreditCard },
];

export function PaymentFlow({
  orderId,
  reference,
  amountCents,
  currency,
  defaultPhone,
  isDonation,
}: PaymentFlowProps) {
  const t = useTranslations('checkout');
  const [state, formAction] = useActionState(startCheckoutAction, ESTADO_INICIAL);

  const [tentativas, setTentativas] = useState(0);
  const [metodo, setMetodo] = useState<GatewayMethod>('MPESA');

  const valor = formatMoney(amountCents, { currency });
  const checkout = state.checkout;

  /**
   * O que aconteceu DEPOIS da resposta do servidor: a consulta em ciclo que
   * confirmou o pagamento, ou o "tentar outra vez" que devolve ao formulario.
   *
   * Guarda a resposta sobre a qual foi feito. Quando a pessoa submete de novo,
   * `state.checkout` passa a ser outro objecto e esta sobreposicao deixa de
   * valer por si -- sem efeito nenhum a limpa-la, e sem o risco de uma resposta
   * velha mandar no ecra depois de ja haver uma nova.
   */
  const [sobreposto, setSobreposto] = useState<(Resultado & { sobre?: Checkout }) | null>(null);

  const { fase, mensagem } =
    sobreposto && sobreposto.sobre === checkout ? sobreposto : faseDoCheckout(checkout);

  // O unico efeito deste ecra, e e mesmo um: mandar o browser para a pagina
  // segura do NetShop, no caso do cartao. Sair daqui e falar com o mundo, nao
  // calcular estado.
  const urlDoCartao = checkout?.checkoutUrl;
  useEffect(() => {
    if (urlDoCartao) window.location.href = urlDoCartao;
  }, [urlDoCartao]);

  // Consulta o estado enquanto espera. Quem decide que esta pago e a gateway.
  const consultar = useCallback(async () => {
    const estado = await checkPaymentAction(orderId);
    if (!estado) return;

    if (estado.status === 'PAID') {
      setSobreposto({ sobre: checkout, fase: 'pago', mensagem: estado.message });
    } else if (estado.status === 'FAILED') {
      setSobreposto({
        sobre: checkout,
        fase: 'falhou',
        mensagem: estado.failureReason ?? estado.message,
      });
    }
  }, [orderId, checkout]);

  useEffect(() => {
    if (fase !== 'a-esperar' || tentativas >= MAXIMO_TENTATIVAS) return;

    const temporizador = window.setTimeout(() => {
      setTentativas((n) => n + 1);
      void consultar();
    }, INTERVALO_MS);

    return () => window.clearTimeout(temporizador);
  }, [fase, tentativas, consultar]);

  // ---------------------------------------------------------------- pago

  if (fase === 'pago') {
    return (
      <div className="rounded-lg bg-surface p-6 text-center shadow-level1 sm:p-10">
        <CheckCircle2 className="mx-auto size-14 text-primary" aria-hidden />
        <h2 className="mt-4 text-headline-small text-on-surface">{t('paid.title')}</h2>
        <p className="mt-2 text-body-large text-on-surface-variant">
          {isDonation ? t('paid.description') : t('paid.descriptionItem')}
        </p>
        <p className="mt-6 rounded-sm bg-primary-container px-4 py-3 text-body-medium text-on-primary-container">
          {t('paid.receipt', { reference })}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <LinkButton href="/conta" variant="filled">
            {t('paid.myAccount')}
          </LinkButton>
          <LinkButton href="/" variant="text">
            {t('paid.home')}
          </LinkButton>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------- falhou

  if (fase === 'falhou') {
    return (
      <div className="rounded-lg bg-surface p-6 shadow-level1 sm:p-10">
        <div className="flex items-start gap-3">
          <XCircle className="mt-1 size-8 shrink-0 text-error" aria-hidden />
          <div>
            <h2 className="text-headline-small text-on-surface">{t('failed.title')}</h2>
            {mensagem ? (
              <p className="mt-2 text-body-large text-on-surface-variant">{mensagem}</p>
            ) : null}
          </div>
        </div>

        <p className="mt-6 text-body-small text-on-surface-variant">
          {t('failed.help', { reference })}
        </p>

        <Button
          variant="filled"
          className="mt-6"
          onClick={() => {
            setSobreposto({ sobre: checkout, fase: 'escolher', mensagem: null });
            setTentativas(0);
          }}
        >
          {t('failed.tryAgain')}
        </Button>
      </div>
    );
  }

  // ----------------------------------------------------------- a esperar

  if (fase === 'a-esperar') {
    const esgotou = tentativas >= MAXIMO_TENTATIVAS;
    const url = urlDoCartao;

    return (
      <div className="rounded-lg bg-surface p-6 shadow-level1 sm:p-10">
        <div className="flex items-start gap-4">
          <Loader2 className="mt-1 size-8 shrink-0 animate-spin text-primary" aria-hidden />
          <div className="min-w-0">
            <h2 className="text-headline-small text-on-surface">
              {url ? t('redirecting') : t('waiting.title')}
            </h2>
            <p className="mt-2 text-body-large text-on-surface-variant" aria-live="polite">
              {mensagem ?? t('waiting.description')}
            </p>
            {esgotou ? (
              <p className="mt-3 text-body-medium text-on-surface-variant">
                {t('waiting.stillWaiting')}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          {url ? (
            <a
              href={url}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-6 text-label-large text-on-primary"
            >
              <ExternalLink className="size-4" aria-hidden />
              {t('openCheckout')}
            </a>
          ) : null}

          <Button
            variant="outlined"
            onClick={() => {
              setTentativas(0);
              void consultar();
            }}
          >
            {t('waiting.checkAgain')}
          </Button>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------ escolher

  return (
    <form action={formAction} className="rounded-lg bg-surface p-6 shadow-level1 sm:p-8">
      <input type="hidden" name="orderId" value={orderId} />

      {state.error ? (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-sm bg-error-container p-4 text-on-error-container"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p className="text-body-medium">{state.error}</p>
        </div>
      ) : null}

      <fieldset>
        <legend className="text-title-medium text-on-surface">{t('chooseMethod')}</legend>

        <div
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onChange={(event) => {
            const alvo = event.target as HTMLInputElement;
            if (alvo.name === 'method') setMetodo(alvo.value as GatewayMethod);
          }}
        >
          {METODOS.map(({ value, icon: Icone }) => (
            <ChoiceCard
              key={value}
              name="method"
              value={value}
              defaultChecked={value === 'MPESA'}
              icon={<Icone className="size-5" aria-hidden />}
              title={t(`methods.${value.toLowerCase()}` as 'methods.mpesa')}
              description={t(`methods.${value.toLowerCase()}Hint` as 'methods.mpesaHint')}
            />
          ))}
        </div>
      </fieldset>

      {/* O cartao nao leva telemovel: o numero nunca passa por nos. */}
      {metodo === 'CARD' ? null : (
        <Field
          label={t('payerPhone')}
          htmlFor="payerPhone"
          hint={t('payerPhoneHint')}
          required
          className="mt-6"
          {...(state.fields?.['payerPhone'] ? { error: state.fields['payerPhone'] } : {})}
        >
          <TextField
            id="payerPhone"
            name="payerPhone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="84 123 4567"
            defaultValue={defaultPhone ?? ''}
            required
            invalid={Boolean(state.fields?.['payerPhone'])}
          />
        </Field>
      )}

      <SubmitButton pendingLabel={t('paying')} className="mt-8 w-full">
        {t('pay', { amount: valor })}
      </SubmitButton>
    </form>
  );
}
