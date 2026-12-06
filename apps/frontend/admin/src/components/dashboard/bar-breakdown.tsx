import { formatMoney } from '@igreja/shared';

/**
 * De onde veio o dinheiro, em barras.
 *
 * Barras HORIZONTAIS porque os rotulos sao palavras ("Bilhete de evento") e
 * nao datas: na vertical ficariam inclinados ou cortados, e um rotulo
 * inclinado le-se duas vezes mais devagar.
 *
 * UMA SO COR para todas as barras, de proposito. As barras nao sao sete
 * categorias que se identificam pela cor -- sao sete medidas da mesma coisa,
 * e o comprimento ja diz tudo. Pinta-las de sete cores obrigava a procurar
 * uma legenda para ler o que o olho ja tinha percebido, e gastava a paleta
 * que fica reservada para os estados (verde = pago, vermelho = falhou).
 *
 * Ordenadas da maior para a menor: com o eixo em palavras nao ha ordem
 * natural nenhuma, por isso a ordem util e a grandeza.
 */
interface BarRow {
  key: string;
  label: string;
  valueCents: number;
  /** Segunda linha do rotulo: "12 encomendas". */
  detail?: string;
}

interface BarBreakdownProps {
  rows: BarRow[];
  currency?: string;
  /** Mostrado quando nao ha nada para desenhar. */
  emptyLabel: string;
}

export function BarBreakdown({ rows, currency = 'MZN', emptyLabel }: BarBreakdownProps) {
  const comValor = rows.filter((linha) => linha.valueCents > 0);

  if (comValor.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-body-small text-on-surface-variant">{emptyLabel}</p>
    );
  }

  const ordenadas = [...comValor].sort((a, b) => b.valueCents - a.valueCents);
  // A escala e relativa a maior barra, nao ao total: com um total como maximo,
  // tudo o que nao e a maior fonte vira um risco indistinguivel.
  const maior = ordenadas[0]!.valueCents;

  return (
    <ul className="flex flex-col gap-3 px-4 py-4 sm:px-5">
      {ordenadas.map((linha) => (
        <li key={linha.key} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-4">
            <span className="min-w-0 truncate text-body-medium text-on-surface">
              {linha.label}
              {linha.detail ? (
                <span className="ml-2 text-body-small text-on-surface-variant">{linha.detail}</span>
              ) : null}
            </span>
            {/*
              O valor fica a direita, em tinta normal e nao na cor da barra: o
              numero e texto, a cor e da marca que o acompanha.
            */}
            <span className="shrink-0 text-label-large text-on-surface tabular-nums">
              {formatMoney(linha.valueCents, { currency })}
            </span>
          </div>

          {/*
            A barra e decoracao do numero que esta por cima -- por isso
            aria-hidden: um leitor de ecra que a anunciasse lia o mesmo valor
            duas vezes, uma delas em percentagem inventada.
          */}
          <div className="h-2 w-full rounded-xs bg-surface-container-high" aria-hidden>
            <div
              className="h-full rounded-r-xs bg-primary"
              style={{ width: `${Math.max((linha.valueCents / maior) * 100, 2)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
