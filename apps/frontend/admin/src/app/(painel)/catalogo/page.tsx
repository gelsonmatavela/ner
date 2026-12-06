import type { Metadata } from 'next';
import { Plus } from 'lucide-react';
import { formatDateTime, formatMoney } from '@igreja/shared';
import { CatalogItemForm } from '@/components/forms/catalog-item-form';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField } from '@/components/ui/field';
import { FilterBar, FilterField } from '@/components/ui/filter-bar';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Td, TableFrame, Th, Tr } from '@/components/ui/table';
import { errorMessage } from '@/lib/api';
import { SOURCE_LABELS } from '@/lib/labels';
import { listCatalog } from '@/lib/revenue';
import { requireSession } from '@/lib/session';
import type { Availability, RevenueSource } from '@/lib/types';

export const metadata: Metadata = { title: 'Catalogo' };

const FONTES = Object.keys(SOURCE_LABELS) as RevenueSource[];

/**
 * Quanto ainda ha, em palavras.
 *
 * As tres situacoes dizem-se de forma diferente porque significam coisas
 * diferentes: "3 em stock" e uma prateleira a esvaziar, "3 lugares" e uma
 * sala quase cheia, e "sem limite" nao e um numero nenhum.
 */
function disponibilidade(availability: Availability): string {
  if (availability.soldOut) return 'Esgotado';

  switch (availability.kind) {
    case 'STOCK':
      return `${availability.remaining ?? 0} em stock`;
    case 'SEATS':
      return `${availability.remaining ?? 0} lugares de ${availability.total ?? 0}`;
    default:
      return 'Sem limite';
  }
}

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; source?: string }>;
}) {
  await requireSession();

  const params = await searchParams;
  const page = Number(params.page) > 1 ? Number(params.page) : 1;
  const source =
    params.source && FONTES.includes(params.source as RevenueSource)
      ? (params.source as RevenueSource)
      : undefined;

  let resultado;
  try {
    resultado = await listCatalog({ page, pageSize: 20, source });
  } catch (error) {
    return (
      <>
        <PageHeader title="Catalogo" />
        <Card>
          <ErrorState
            title="Nao foi possivel carregar o catalogo"
            message={errorMessage(error, 'A API nao respondeu.')}
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Catalogo"
        description="Tudo o que a igreja oferece, pago ou gratuito: loja, conteudo, bilhetes e cursos."
      />

      {/*
        O formulario comeca fechado dentro de um <details>: a pagina serve
        sobretudo para consultar, e um formulario de dez campos aberto por cima
        da tabela empurrava para baixo aquilo que se vem ver. Sem JavaScript --
        o <details> e do HTML.
      */}
      <details className="mb-4 rounded-md border border-outline-variant bg-surface">
        <summary className="state-layer flex cursor-pointer list-none items-center gap-2 rounded-md px-4 py-3 text-label-large text-primary sm:px-5">
          <Plus className="size-4" aria-hidden />
          Novo artigo
        </summary>
        <div className="border-t border-outline-variant px-4 py-4 sm:px-5">
          <CatalogItemForm />
        </div>
      </details>

      <Card>
        <CardHeader
          title={`${resultado.meta.total} ${resultado.meta.total === 1 ? 'artigo' : 'artigos'}`}
        />

        <FilterBar action="/catalogo">
          <FilterField label="Tipo" htmlFor="source">
            <SelectField id="source" name="source" defaultValue={source ?? ''}>
              <option value="">Todos</option>
              {FONTES.map((fonte) => (
                <option key={fonte} value={fonte}>
                  {SOURCE_LABELS[fonte]}
                </option>
              ))}
            </SelectField>
          </FilterField>
        </FilterBar>

        {resultado.data.length === 0 ? (
          <EmptyState
            title={source ? 'Nada deste tipo' : 'O catalogo esta vazio'}
            description="Crie o primeiro artigo em “Novo artigo”, aqui em cima."
          />
        ) : (
          <TableFrame>
            <thead>
              <tr>
                <Th>Artigo</Th>
                <Th>Tipo</Th>
                <Th align="right">Preco</Th>
                <Th>Disponivel</Th>
                <Th>Quando</Th>
                <Th>Estado</Th>
              </tr>
            </thead>
            <tbody>
              {resultado.data.map((item) => (
                <Tr key={item.id}>
                  <Td>
                    <span className="block text-on-surface">{item.name}</span>
                    <span className="block text-body-small text-on-surface-variant">
                      /{item.slug}
                    </span>
                  </Td>
                  <Td>{SOURCE_LABELS[item.source]}</Td>
                  <Td money>
                    {item.priceCents === 0
                      ? 'Gratuito'
                      : formatMoney(item.priceCents, { currency: item.currency })}
                  </Td>
                  <Td>
                    {item.availability.soldOut ? (
                      <Badge label="Esgotado" tone="negative" />
                    ) : (
                      <span className="text-on-surface-variant">
                        {disponibilidade(item.availability)}
                      </span>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-on-surface-variant">
                    {item.startsAt ? formatDateTime(item.startsAt) : '—'}
                  </Td>
                  <Td>
                    <Badge
                      label={item.active ? 'Activo' : 'Inactivo'}
                      tone={item.active ? 'positive' : 'neutral'}
                    />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </TableFrame>
        )}

        <Pagination meta={resultado.meta} basePath="/catalogo" params={{ source }} />
      </Card>
    </>
  );
}
