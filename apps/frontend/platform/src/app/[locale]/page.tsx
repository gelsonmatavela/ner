import { setRequestLocale } from 'next-intl/server';
import { AboutPreview } from '@/components/sections/about-preview';
import { CallToActionSection } from '@/components/sections/cta-section';
import { ContactSection } from '@/components/sections/contact-section';
import { EventsPreview } from '@/components/sections/events-preview';
import { Hero } from '@/components/sections/hero';
import { MinistriesSection } from '@/components/sections/ministries-section';
import { ProjectsSection } from '@/components/sections/projects-section';
import { QuickAccess } from '@/components/sections/quick-access';
import { SermonsPreview } from '@/components/sections/sermons-preview';
import { assertLocale } from '@/i18n/resolve-locale';

export default async function HomePage({ params }: PageProps<'/[locale]'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  return (
    <>
      <Hero />
      <QuickAccess />
      <AboutPreview />
      <MinistriesSection />
      <EventsPreview />
      <SermonsPreview />
      <ProjectsSection />
      <CallToActionSection />
      <ContactSection />
    </>
  );
}
