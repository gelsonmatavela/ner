import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CourseCard } from '@/components/cards/course-card';
import { courses } from '@/config/courses';
import { PageHero } from '@/components/ui/page-hero';
import { Stagger, StaggerItem } from '@/components/ui/motion';
import { assertLocale } from '@/i18n/resolve-locale';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/cursos'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'pages.courses' });
  return { title: t('metaTitle'), description: t('metaDescription') };
}

export default async function CoursesPage({ params }: PageProps<'/[locale]/cursos'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'courses' });
  const tImages = await getTranslations({ locale, namespace: 'images' });

  return (
    <>
      <PageHero
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
        image="/images/louvor-mulher.jpg"
        imageAlt={tImages('courses')}
      />

      <section className="bg-surface-container-low py-16 lg:py-24">
        <div className="container-page">
          <Stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <StaggerItem key={course.key} className="min-w-0">
                <CourseCard course={course} />
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
    </>
  );
}
