import type { Metadata } from 'next';
import { Suspense } from 'react';
import { GraduationCap } from 'lucide-react';
import {
  CatalogDetailLoader,
  CatalogDetailSkeleton,
} from '@/components/catalog/catalog-detail-loader';
import { getCatalogMeta } from '@/lib/catalog';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/cursos/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const meta = await getCatalogMeta(slug);
  if (!meta) return {};
  return { title: meta.name, description: meta.summary ?? undefined };
}

/**
 * A casca e estatica; o miolo espera pela API dentro do `<Suspense>`.
 *
 * Esta pagina deixou de ser pre-renderizada por completo de proposito: o stock
 * e os lugares disponiveis mudam a cada compra, e uma pagina gerada no build
 * mostraria os numeros de quando o site foi publicado -- precisamente os que
 * nao podem estar errados.
 */
export default function CoursePage({ params }: PageProps<'/[locale]/cursos/[slug]'>) {
  return (
    <Suspense fallback={<CatalogDetailSkeleton />}>
      <CatalogDetailLoader params={params} section="courses" icon={GraduationCap} />
    </Suspense>
  );
}
