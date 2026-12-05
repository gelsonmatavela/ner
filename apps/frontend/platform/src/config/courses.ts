/**
 * Cursos. CONTEUDO DE DEMONSTRACAO (fase 6 do backend).
 * Precos em centavos; 0 = gratuito.
 */
export type CourseLevel = 'intro' | 'intermediate' | 'advanced';

export const courses = [
  {
    key: 'newBelievers',
    level: 'intro',
    lessons: 8,
    weeks: 8,
    priceCents: 0,
    scheduleKey: 'sundayAfternoon',
  },
  {
    key: 'baptismClass',
    level: 'intro',
    lessons: 4,
    weeks: 4,
    priceCents: 0,
    scheduleKey: 'saturdayMorning',
  },
  {
    key: 'familyFinances',
    level: 'intermediate',
    lessons: 10,
    weeks: 10,
    priceCents: 75000,
    scheduleKey: 'wednesdayEvening',
  },
  {
    key: 'entrepreneurship',
    level: 'intermediate',
    lessons: 12,
    weeks: 12,
    priceCents: 120000,
    scheduleKey: 'saturdayMorning',
  },
  {
    key: 'biblicalLeadership',
    level: 'advanced',
    lessons: 16,
    weeks: 16,
    priceCents: 180000,
    scheduleKey: 'fridayEvening',
  },
  {
    key: 'worshipSchool',
    level: 'intermediate',
    lessons: 12,
    weeks: 12,
    priceCents: 90000,
    scheduleKey: 'saturdayAfternoon',
  },
] as const satisfies ReadonlyArray<{
  key: string;
  level: CourseLevel;
  lessons: number;
  weeks: number;
  priceCents: number;
  scheduleKey: string;
}>;

export type Course = (typeof courses)[number];

export const courseLevelStyles: Record<CourseLevel, string> = {
  intro: 'bg-secondary-container text-on-secondary-container',
  intermediate: 'bg-tertiary-container text-on-tertiary-container',
  advanced: 'bg-primary-container text-on-primary-container',
};
