import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { primaryPhone } from '@/config/church';

/**
 * O aviso de que isto NAO e um servico de emergencia.
 *
 * Aparece no topo da seccao e outra vez junto ao botao de urgencia, e nao e
 * repeticao por descuido. Quem chega a esta pagina em crise nao le a pagina
 * toda: le o que esta onde carrega.
 *
 * O "urgente" desta seccao significa "um voluntario responde assim que puder"
 * -- nao "ha alguem agora". Os psicologos sao voluntarios da igreja, podem
 * estar a trabalhar, a dormir ou sem rede. Deixar essa ambiguidade de pe seria
 * o erro mais caro desta funcionalidade inteira: alguem em perigo a esperar
 * por uma resposta que a interface insinuou ser imediata.
 *
 * Por isso o aviso manda para onde ha mesmo alguem a atender a toda a hora, e
 * so depois oferece o pedido urgente.
 */
export function CrisisNotice({ compact = false }: { compact?: boolean }) {
  const t = useTranslations('therapy.crisis');

  return (
    <div
      role="note"
      className={
        compact
          ? 'flex items-start gap-3 rounded-sm bg-error-container px-4 py-3 text-on-error-container'
          : 'flex items-start gap-4 rounded-md bg-error-container p-5 text-on-error-container'
      }
    >
      <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className={compact ? 'text-label-large' : 'text-title-small'}>{t('title')}</p>
        <p className={compact ? 'mt-1 text-body-small' : 'mt-2 text-body-medium'}>{t('body')}</p>
        {compact ? null : (
          <p className="mt-3 text-body-medium">
            {t('church')}{' '}
            <a href={primaryPhone.href} className="font-medium underline underline-offset-4">
              {primaryPhone.label}
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
