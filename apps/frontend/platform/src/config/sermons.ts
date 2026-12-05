import { FileText, Headphones, Video } from 'lucide-react';

/**
 * Pregacoes, estudos e outros conteudos.
 *
 * CONTEUDO DE DEMONSTRACAO. Equivalente a fase 6 do backend (conteudo).
 * `media` escolhe o icone e o verbo do cartao; `href` fica a null enquanto nao
 * houver ficheiros reais -- o cartao entra em modo "em breve".
 */
export type SermonMedia = 'video' | 'audio' | 'text';

export const sermonMediaIcons: Record<SermonMedia, typeof Video> = {
  video: Video,
  audio: Headphones,
  text: FileText,
};

export const sermons = [
  {
    key: 'faithfulInLittle',
    seriesKey: 'stewardship',
    speakerKey: 'pastorSamuel',
    publishedAt: '2026-11-29',
    durationMinutes: 42,
    media: 'video',
    href: null,
  },
  {
    key: 'workAndWorship',
    seriesKey: 'stewardship',
    speakerKey: 'pastorSamuel',
    publishedAt: '2026-11-22',
    durationMinutes: 38,
    media: 'video',
    href: null,
  },
  {
    key: 'generousCommunity',
    seriesKey: 'stewardship',
    speakerKey: 'pastoraLidia',
    publishedAt: '2026-11-15',
    durationMinutes: 35,
    media: 'audio',
    href: null,
  },
  {
    key: 'familyThatPrays',
    seriesKey: 'family',
    speakerKey: 'pastorSamuel',
    publishedAt: '2026-11-08',
    durationMinutes: 40,
    media: 'video',
    href: null,
  },
  {
    key: 'raisingChildren',
    seriesKey: 'family',
    speakerKey: 'pastoraLidia',
    publishedAt: '2026-11-01',
    durationMinutes: 33,
    media: 'audio',
    href: null,
  },
  {
    key: 'studyRomans',
    seriesKey: 'bibleStudy',
    speakerKey: 'deaconJoao',
    publishedAt: '2026-10-25',
    durationMinutes: 0,
    media: 'text',
    href: null,
  },
] as const satisfies ReadonlyArray<{
  key: string;
  seriesKey: string;
  speakerKey: string;
  publishedAt: string;
  durationMinutes: number;
  media: SermonMedia;
  href: string | null;
}>;

export type Sermon = (typeof sermons)[number];

export const sermonSeries = ['stewardship', 'family', 'bibleStudy'] as const;
export type SermonSeries = (typeof sermonSeries)[number];
