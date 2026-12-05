import { Facebook, Instagram, Youtube } from '@/components/ui/social-icons';

/**
 * Dados da igreja.
 *
 * CONTEUDO DE DEMONSTRACAO: a igreja, as moradas, os contactos e os numeros
 * abaixo sao ficticios e existem para o site ter forma. Substituir pelos dados
 * reais antes de publicar. Quando o backend expuser a igreja por slug
 * (GET /v1/churches/slug/:slug), este ficheiro passa a ser o fallback.
 *
 * Aqui so vive o que NAO se traduz: nomes proprios, numeros, moradas e links.
 * Toda a prosa esta em messages/pt.json e messages/en.json.
 */
export const church = {
  name: 'Igreja Vida Nova',
  shortName: 'Vida Nova',
  /** Usado no URL da plataforma multi-igreja (/[igreja]) quando esta chegar. */
  slug: 'vida-nova',
  foundedYear: 1998,

  address: {
    street: 'Av. Julius Nyerere, 1234',
    neighbourhood: 'Bairro Polana',
    city: 'Maputo',
    province: 'Maputo Cidade',
    country: 'Moçambique',
    mapsUrl: 'https://maps.google.com/?q=Av.+Julius+Nyerere+Maputo',
  },

  phones: [
    { label: '+258 84 123 4567', href: 'tel:+258841234567' },
    { label: '+258 86 123 4567', href: 'tel:+258861234567' },
  ],

  emails: [
    { label: 'geral@vidanova.co.mz', href: 'mailto:geral@vidanova.co.mz' },
    { label: 'secretaria@vidanova.co.mz', href: 'mailto:secretaria@vidanova.co.mz' },
  ],

  social: [
    { name: 'facebook', href: 'https://facebook.com', icon: Facebook },
    { name: 'instagram', href: 'https://instagram.com', icon: Instagram },
    { name: 'youtube', href: 'https://youtube.com', icon: Youtube },
  ],
} as const;

export const primaryPhone = church.phones[0];
export const primaryEmail = church.emails[0];

/**
 * Horarios. `dayKey` e `labelKey` apontam para messages; as horas ficam aqui
 * porque sao iguais em qualquer lingua.
 */
export const serviceTimes = [
  { key: 'sundayMain', dayKey: 'sunday', time: '09:00', duration: '2h' },
  { key: 'sundayEvening', dayKey: 'sunday', time: '17:00', duration: '1h30' },
  { key: 'wednesday', dayKey: 'wednesday', time: '18:30', duration: '1h30' },
  { key: 'friday', dayKey: 'friday', time: '18:30', duration: '2h' },
] as const satisfies ReadonlyArray<{
  key: string;
  dayKey: 'sunday' | 'wednesday' | 'friday';
  time: string;
  duration: string;
}>;

export type ServiceTime = (typeof serviceTimes)[number];

/** Numeros que a igreja mostra na pagina "Sobre". */
export const churchStats = [
  { key: 'members', value: '1.200+' },
  { key: 'yearsServing', value: '27' },
  { key: 'ministries', value: '12' },
  { key: 'projects', value: '8' },
] as const;

export const developer = {
  name: 'Mesquita Group',
  href: 'https://mesquitagroup.co.mz',
};
