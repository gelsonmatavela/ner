/**
 * Dados de desenvolvimento da Igreja NER.
 *
 * Cria a igreja, as contas de teste, os beneficiarios e todo o catalogo que o
 * site mostra -- artigos da loja, bilhetes, cursos e a musica do coro.
 *
 * Correr com: pnpm --filter backend db:seed
 * E idempotente (upsert por slug), por isso pode correr as vezes que forem
 * precisas sem duplicar nada.
 *
 * NOTA: o texto aqui e o mesmo que estava em `messages/pt.json` no frontend.
 * A partir de agora a base de dados e a fonte: mexer no preco de um artigo e
 * mexer aqui (ou no painel, quando existir), nao no ficheiro de traducoes.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/lib/password.js';

const connectionString = process.env['DATABASE_URL'];
if (!connectionString) {
  process.stderr.write('DATABASE_URL nao definido. Copie .env.example para .env.\n');
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const CHURCH_SLUG = 'ner';

/** Palavra-passe das contas de teste. So vale em desenvolvimento. */
const SENHA_DEMO = 'ner-desenvolvimento-2026';

// ---------------------------------------------------------------- catalogo

type SeedItem = {
  slug: string;
  source: 'PRODUCT' | 'DIGITAL' | 'EVENT_TICKET' | 'COURSE';
  name: string;
  summary: string;
  description: string;
  priceCents: number;
  imageUrl?: string;
  stock?: number;
  capacity?: number;
  startsAt?: string;
  endsAt?: string;
  location?: string;
  maxPerOrder?: number;
  requiresRegistration?: boolean;
  /** Pontos base para o coro. O resto fica para a igreja. */
  artistBasisPoints?: number;
};

/** Loja: artigos fisicos feitos pelos ministerios e pela comunidade. */
const PRODUTOS: SeedItem[] = [
  {
    slug: 'devocional-diario',
    source: 'PRODUCT',
    name: 'Devocional diario',
    summary: '365 meditacoes curtas escritas pela equipa pastoral.',
    description:
      'Uma pagina por dia, com um texto biblico, uma reflexao de poucos paragrafos e uma pergunta para levar para a semana. Escrito pela equipa pastoral da NER ao longo de dois anos. Capa mole, 384 paginas.',
    priceCents: 45_000,
    stock: 40,
  },
  {
    slug: 'biblia-de-estudo',
    source: 'PRODUCT',
    name: 'Biblia de estudo',
    summary: 'Edicao em portugues com notas e mapas.',
    description:
      'Edicao de estudo em portugues, com notas de rodape, introducoes a cada livro, mapas a cores e concordancia. E a biblia usada nos grupos de casa e na escola de lideres.',
    priceCents: 180_000,
    stock: 15,
    maxPerOrder: 3,
  },
  {
    slug: 'camisa-do-coro',
    source: 'PRODUCT',
    name: 'Camisa do coro',
    summary: 'Algodao, bordada a mao pelo ministerio de mulheres.',
    description:
      'Camisa de algodao com o bordado do coro feito a mao pelo ministerio de mulheres. Tamanhos S a XXL -- indique o tamanho na nota da encomenda. Cada camisa leva cerca de tres horas a bordar.',
    priceCents: 65_000,
    stock: 25,
  },
  {
    slug: 'bolsa-de-capulana',
    source: 'PRODUCT',
    name: 'Bolsa de capulana',
    summary: 'Feita pelas artesas do grupo de accao social.',
    description:
      'Bolsa forrada, feita com capulana comprada no mercado do Macuti e costurada pelas artesas do grupo de accao social. Cada bolsa e unica: o padrao depende do tecido que havia nessa semana.',
    priceCents: 85_000,
    stock: 12,
  },
  {
    slug: 'pulseira-de-missangas',
    source: 'PRODUCT',
    name: 'Pulseira de missangas',
    summary: 'Trabalho dos jovens do projecto de oficio.',
    description:
      'Feita pelos jovens do projecto de oficio, que aprendem a trabalhar missanga e a gerir a venda do que produzem. O valor vai todo para o material e para a bolsa dos aprendizes.',
    priceCents: 15_000,
    // A zero de proposito: e o artigo que mostra o estado "esgotado" no site.
    stock: 0,
  },
  {
    slug: 'mel-da-machamba',
    source: 'PRODUCT',
    name: 'Mel da machamba',
    summary: 'Frasco de 500 g, colhido no apiario comunitario.',
    description:
      'Mel colhido no apiario comunitario que a igreja mantem desde 2021. Frasco de vidro de 500 g. A colheita e sazonal -- quando esgota, so volta a haver na epoca seguinte.',
    priceCents: 35_000,
    stock: 30,
  },
  {
    slug: 'castanha-de-caju',
    source: 'PRODUCT',
    name: 'Castanha de caju',
    summary: 'Pacote de 250 g, torrada e embalada pela cooperativa.',
    description:
      'Castanha comprada aos produtores de Sofala, torrada e embalada pela cooperativa da igreja. Pacote de 250 g, sem sal adicionado.',
    priceCents: 28_000,
    stock: 50,
  },
];

/** Conteudo digital: aqui e que a divisao com o cantor faz sentido. */
const DIGITAIS: SeedItem[] = [
  {
    slug: 'album-do-coro',
    source: 'DIGITAL',
    name: 'Album do coro',
    summary: 'Doze cancoes gravadas ao vivo no templo.',
    description:
      'Doze cancoes gravadas ao vivo durante tres cultos de Setembro, sem retoques de estudio. Descarregavel em MP3 e FLAC depois do pagamento confirmado.\n\n70% do valor de cada compra vai directamente para o coro; os restantes 30% ficam para a igreja, para manter o equipamento de som.',
    priceCents: 30_000,
    imageUrl: '/images/palco-louvor.jpg',
    // A razao de ser deste projecto: a musica divide-se com quem a fez.
    artistBasisPoints: 7000,
  },
];

/** Cultos e encontros especiais. Os gratuitos tambem passam por aqui: a
 *  inscricao conta para a lotacao, mesmo sem dinheiro a mudar de maos. */
const EVENTOS: SeedItem[] = [
  {
    slug: 'noite-de-natal',
    source: 'EVENT_TICKET',
    name: 'Noite de Natal',
    summary: 'Cantata do coro, mensagem curta e ceia partilhada.',
    description:
      'Uma noite para a familia inteira. O coro apresenta a cantata de Natal, ha uma mensagem curta e no fim partilha-se a ceia no patio. Entrada livre -- so pedimos inscricao para sabermos quantas cadeiras por.',
    priceCents: 0,
    capacity: 800,
    startsAt: '2026-12-24T17:00:00.000Z',
    endsAt: '2026-12-24T20:00:00.000Z',
    location: 'Templo principal',
    requiresRegistration: true,
    maxPerOrder: 8,
  },
  {
    slug: 'vigilia-de-fim-de-ano',
    source: 'EVENT_TICKET',
    name: 'Vigilia de fim de ano',
    summary: 'Entramos no ano novo em oracao, com testemunhos e louvor.',
    description:
      'Comecamos as 21:00 com louvor, seguem-se testemunhos do ano que passou e entramos no ano novo em oracao. Ha cha e pao a meio da noite. Entrada livre.',
    priceCents: 0,
    capacity: 800,
    startsAt: '2026-12-31T19:00:00.000Z',
    endsAt: '2026-12-31T23:00:00.000Z',
    location: 'Templo principal',
    requiresRegistration: true,
    maxPerOrder: 8,
  },
  {
    slug: 'conferencia-da-juventude',
    source: 'EVENT_TICKET',
    name: 'Conferencia da Juventude',
    summary: 'Dois dias de ensino, oficinas e musica para jovens.',
    description:
      'Dois dias com oradores convidados, oficinas praticas (financas, namoro, trabalho) e um concerto no sabado a noite. O bilhete cobre os almocos dos dois dias e o material das oficinas.',
    priceCents: 25_000,
    capacity: 400,
    startsAt: '2027-01-16T06:30:00.000Z',
    endsAt: '2027-01-17T15:00:00.000Z',
    location: 'Templo principal',
    requiresRegistration: true,
    maxPerOrder: 6,
  },
  {
    slug: 'dia-da-comunidade',
    source: 'EVENT_TICKET',
    name: 'Dia da Comunidade',
    summary: 'Consultas gratuitas, corte de cabelo e apoio escolar.',
    description:
      'Um sabado inteiro ao servico do bairro: rastreio de tensao e diabetes, corte de cabelo, explicacoes para a escola primaria e aconselhamento. Tudo gratuito, para quem aparecer.',
    priceCents: 0,
    capacity: 300,
    startsAt: '2027-02-07T06:00:00.000Z',
    endsAt: '2027-02-07T12:00:00.000Z',
    location: 'Patio da igreja',
    requiresRegistration: false,
    maxPerOrder: 10,
  },
  {
    slug: 'formacao-de-lideres',
    source: 'EVENT_TICKET',
    name: 'Formacao de lideres',
    summary: 'Dia intensivo para lideres de grupos de casa.',
    description:
      'Formacao obrigatoria para quem lidera um grupo de casa ou um ministerio. Um dia inteiro, com almoco incluido. Quatro sessoes: cuidar de pessoas, ensinar a Biblia, gerir conflitos e prestar contas.',
    priceCents: 50_000,
    capacity: 120,
    startsAt: '2027-02-21T07:00:00.000Z',
    endsAt: '2027-02-21T14:00:00.000Z',
    location: 'Anexo',
    requiresRegistration: true,
    maxPerOrder: 4,
  },
  {
    slug: 'retiro-de-casais',
    source: 'EVENT_TICKET',
    name: 'Retiro de casais',
    summary: 'Tres dias fora da cidade, para casais pararem e conversarem.',
    description:
      'Tres dias no Savane, com sessoes de manha, tarde livre e noites de conversa. O valor cobre alojamento, refeicoes e transporte. Ha apoio para casais que nao consigam pagar -- fale com a secretaria.\n\nLotacao de 30 casais. O preco e por casal.',
    priceCents: 350_000,
    capacity: 60,
    startsAt: '2027-03-13T05:00:00.000Z',
    endsAt: '2027-03-15T14:00:00.000Z',
    location: 'Savane',
    requiresRegistration: true,
    maxPerOrder: 2,
  },
];

/** Cursos. Os gratuitos continuam a precisar de inscricao: ha lugares. */
const CURSOS: SeedItem[] = [
  {
    slug: 'primeiros-passos',
    source: 'COURSE',
    name: 'Primeiros passos',
    summary: 'Para quem comecou agora: o essencial da fe, sem pressa.',
    description:
      'Oito encontros, um por semana, ao domingo a tarde. Para quem comecou agora e quer perceber o essencial sem se sentir perdido. Nao e preciso saber nada de antes.',
    priceCents: 0,
    capacity: 40,
    location: 'Sala 2',
    requiresRegistration: true,
    maxPerOrder: 2,
  },
  {
    slug: 'preparacao-para-o-baptismo',
    source: 'COURSE',
    name: 'Preparacao para o baptismo',
    summary: 'Quatro encontros antes do baptismo, com conversa aberta.',
    description:
      'Quatro encontros ao sabado de manha, antes do baptismo. Fala-se do que significa, do que muda e do que nao muda. Ha espaco para perguntar o que for.',
    priceCents: 0,
    capacity: 30,
    location: 'Sala 1',
    requiresRegistration: true,
    maxPerOrder: 2,
  },
  {
    slug: 'financas-da-familia',
    source: 'COURSE',
    name: 'Financas da familia',
    summary: 'Orcamento, divida e poupanca no contexto mocambicano.',
    description:
      'Dez encontros a quarta-feira a noite. Orcamento domestico, como sair de uma divida, como poupar com rendimento irregular e como falar de dinheiro em casa sem discutir. Material impresso incluido.',
    priceCents: 75_000,
    capacity: 35,
    location: 'Anexo',
    requiresRegistration: true,
    maxPerOrder: 2,
  },
  {
    slug: 'comecar-um-negocio',
    source: 'COURSE',
    name: 'Comecar um negocio',
    summary: 'Do plano ao primeiro cliente, para quem quer montar banca.',
    description:
      'Doze encontros ao sabado de manha, para quem quer montar uma banca, uma barraca ou um servico. Do plano simples ao primeiro cliente, com exercicios feitos no mercado.',
    priceCents: 120_000,
    capacity: 25,
    location: 'Anexo',
    requiresRegistration: true,
    maxPerOrder: 2,
  },
  {
    slug: 'lideranca-biblica',
    source: 'COURSE',
    name: 'Lideranca biblica',
    summary: 'Formacao longa para lideres e futuros diaconos.',
    description:
      'Dezasseis encontros a sexta-feira a noite. Formacao longa, com leituras entre aulas e um trabalho final. Pre-requisito: ja liderar um grupo de casa.',
    priceCents: 180_000,
    capacity: 20,
    location: 'Sala 1',
    requiresRegistration: true,
    maxPerOrder: 1,
  },
  {
    slug: 'escola-de-louvor',
    source: 'COURSE',
    name: 'Escola de louvor',
    summary: 'Teoria musical, instrumento e vida de equipa.',
    description:
      'Doze encontros ao sabado a tarde. Teoria musical basica, pratica no instrumento e o que significa servir numa equipa. Quem nao tem instrumento usa os da igreja durante as aulas.',
    priceCents: 90_000,
    capacity: 24,
    location: 'Sala de musica',
    requiresRegistration: true,
    maxPerOrder: 1,
  },
];

// ------------------------------------------------------------------- seed

async function main() {
  const church = await prisma.church.upsert({
    where: { slug: CHURCH_SLUG },
    update: {
      name: 'Igreja NER',
      city: 'Beira',
      province: 'Sofala',
      address: 'Av. das FPLM, 1234, Bairro Macuti',
      email: 'geral@ner.co.mz',
      phone: '+258841234567',
    },
    create: {
      slug: CHURCH_SLUG,
      name: 'Igreja NER',
      legalName: 'Igreja NER da Beira',
      status: 'ACTIVE',
      email: 'geral@ner.co.mz',
      phone: '+258841234567',
      address: 'Av. das FPLM, 1234, Bairro Macuti',
      city: 'Beira',
      province: 'Sofala',
      primaryColor: '#266a49',
    },
  });

  // --- contas de teste ------------------------------------------------------
  // A mesma palavra-passe em todas, de proposito: so servem em
  // desenvolvimento, e e uma coisa a menos para lembrar.
  const senha = await hashPassword(SENHA_DEMO);

  const contas = [
    { email: 'admin@ner.co.mz', name: 'Administrador NER', role: 'CHURCH_ADMIN', superAdmin: true },
    { email: 'tesouraria@ner.co.mz', name: 'Ana Tesoureira', role: 'TREASURER', superAdmin: false },
    { email: 'membro@ner.co.mz', name: 'Maria Chissano', role: 'MEMBER', superAdmin: false },
  ] as const;

  for (const conta of contas) {
    const user = await prisma.user.upsert({
      where: { email: conta.email },
      update: { name: conta.name, isSuperAdmin: conta.superAdmin },
      create: {
        email: conta.email,
        name: conta.name,
        passwordHash: senha,
        isSuperAdmin: conta.superAdmin,
        emailVerifiedAt: new Date(),
      },
    });

    await prisma.membership.upsert({
      where: { churchId_userId: { churchId: church.id, userId: user.id } },
      update: { role: conta.role, status: 'ACTIVE' },
      create: { churchId: church.id, userId: user.id, role: conta.role, status: 'ACTIVE' },
    });
  }

  // --- beneficiarios --------------------------------------------------------

  let igreja = await prisma.beneficiary.findFirst({
    where: { churchId: church.id, isChurchDefault: true },
  });
  igreja ??= await prisma.beneficiary.create({
    data: { churchId: church.id, kind: 'CHURCH', name: 'Igreja', isChurchDefault: true },
  });

  let coro = await prisma.beneficiary.findFirst({
    where: { churchId: church.id, kind: 'ARTIST', name: 'Coro NER' },
  });
  coro ??= await prisma.beneficiary.create({
    data: {
      churchId: church.id,
      kind: 'ARTIST',
      name: 'Coro NER',
      // Para onde o M-Pesa envia a parte do coro nas liquidacoes.
      payoutPhone: '+258851234567',
    },
  });

  // --- catalogo -------------------------------------------------------------

  const todos = [...PRODUTOS, ...DIGITAIS, ...EVENTOS, ...CURSOS];

  for (const item of todos) {
    const dados = {
      source: item.source,
      name: item.name,
      summary: item.summary,
      description: item.description,
      priceCents: item.priceCents,
      imageUrl: item.imageUrl ?? null,
      stock: item.stock ?? null,
      capacity: item.capacity ?? null,
      location: item.location ?? null,
      startsAt: item.startsAt ? new Date(item.startsAt) : null,
      endsAt: item.endsAt ? new Date(item.endsAt) : null,
      requiresRegistration: item.requiresRegistration ?? false,
      maxPerOrder: item.maxPerOrder ?? 10,
      active: true,
    };

    const criado = await prisma.catalogItem.upsert({
      where: { churchId_slug: { churchId: church.id, slug: item.slug } },
      update: dados,
      create: { ...dados, churchId: church.id, slug: item.slug },
    });

    // A divisao e reescrita a cada seed. Em producao isto nao se faz -- mudar
    // a regra nao deve reescrever vendas antigas -- mas as vendas ja feitas
    // guardam a sua propria copia (OrderItemSplit), por isso nada se perde.
    await prisma.splitRule.deleteMany({ where: { catalogItemId: criado.id } });

    if (item.artistBasisPoints) {
      await prisma.splitRule.createMany({
        data: [
          {
            catalogItemId: criado.id,
            beneficiaryId: coro.id,
            basisPoints: item.artistBasisPoints,
          },
          {
            catalogItemId: criado.id,
            beneficiaryId: igreja.id,
            basisPoints: 10_000 - item.artistBasisPoints,
          },
        ],
      });
    }
  }

  // --- campanha -------------------------------------------------------------

  const campanhaSlug = 'telhado-do-templo';
  const existente = await prisma.campaign.findFirst({
    where: { churchId: church.id, slug: campanhaSlug },
  });
  if (!existente) {
    await prisma.campaign.create({
      data: {
        churchId: church.id,
        slug: campanhaSlug,
        title: 'Telhado do templo',
        summary:
          'Substituicao das chapas da nave principal, danificadas pelas chuvas da ultima epoca.',
        goalCents: 45_000_00,
        active: true,
      },
    });
  }

  // --- psicologos ------------------------------------------------------------
  // Voluntarios da igreja que atendem quem procura ajuda pelo site. Ficam
  // ACTIVE no seed para a pagina publica ter o que mostrar; na vida real
  // nascem PENDING e a administracao aprova.

  const PSICOLOGOS = [
    {
      email: 'psicologa@ner.co.mz',
      name: 'Dra. Celia Nhantumbo',
      displayName: 'Dra. Celia Nhantumbo',
      headline: 'Psicologa clinica — ansiedade, luto e familia',
      bio: 'Trabalho ha doze anos na Beira, sobretudo com adultos que atravessam perdas e periodos de grande ansiedade. Atendo em portugues e sena. A primeira conversa serve para perceber o que a traz aqui — nao precisa de levar nada preparado.',
      licenseRef: 'OPM-2014-0412',
      specialties: ['ansiedade', 'luto', 'familia'],
      languages: ['pt', 'sena'],
      acceptsUrgent: true,
      onDuty: true,
      // Cobra: a marcacao passa pelo ecra de pagamento.
      priceCents: 750_00,
      availability: [
        { weekday: 2, startMinute: 14 * 60, endMinute: 18 * 60 },
        { weekday: 4, startMinute: 14 * 60, endMinute: 18 * 60 },
        { weekday: 6, startMinute: 8 * 60, endMinute: 12 * 60 },
      ],
    },
    {
      email: 'psicologo@ner.co.mz',
      name: 'Tomas Bila',
      displayName: 'Tomas Bila',
      headline: 'Psicologo — adolescentes e jovens adultos',
      bio: 'Acompanho adolescentes e jovens em questoes de escola, identidade e relacoes. Tambem faco acompanhamento de casais em preparacao para o casamento.',
      licenseRef: 'OPM-2019-1187',
      specialties: ['adolescentes', 'casais', 'carreira'],
      languages: ['pt', 'en'],
      acceptsUrgent: false,
      onDuty: false,
      // Voluntario: nao cobra, e a marcacao fica logo feita.
      priceCents: 0,
      availability: [
        { weekday: 1, startMinute: 17 * 60, endMinute: 20 * 60 },
        { weekday: 3, startMinute: 17 * 60, endMinute: 20 * 60 },
      ],
    },
  ] as const;

  for (const psi of PSICOLOGOS) {
    const user = await prisma.user.upsert({
      where: { email: psi.email },
      update: { name: psi.name },
      create: {
        email: psi.email,
        name: psi.name,
        passwordHash: senha,
        emailVerifiedAt: new Date(),
      },
    });

    await prisma.membership.upsert({
      where: { churchId_userId: { churchId: church.id, userId: user.id } },
      update: { role: 'THERAPIST', status: 'ACTIVE' },
      create: { churchId: church.id, userId: user.id, role: 'THERAPIST', status: 'ACTIVE' },
    });

    const perfil = await prisma.therapistProfile.upsert({
      where: { churchId_userId: { churchId: church.id, userId: user.id } },
      update: {
        status: 'ACTIVE',
        displayName: psi.displayName,
        headline: psi.headline,
        bio: psi.bio,
        licenseRef: psi.licenseRef,
        specialties: [...psi.specialties],
        languages: [...psi.languages],
        acceptsUrgent: psi.acceptsUrgent,
        onDuty: psi.onDuty,
        priceCents: psi.priceCents,
      },
      create: {
        churchId: church.id,
        userId: user.id,
        status: 'ACTIVE',
        displayName: psi.displayName,
        headline: psi.headline,
        bio: psi.bio,
        licenseRef: psi.licenseRef,
        specialties: [...psi.specialties],
        languages: [...psi.languages],
        acceptsUrgent: psi.acceptsUrgent,
        onDuty: psi.onDuty,
        priceCents: psi.priceCents,
      },
    });

    await prisma.therapistAvailability.deleteMany({ where: { therapistId: perfil.id } });
    await prisma.therapistAvailability.createMany({
      data: psi.availability.map((janela) => ({ ...janela, therapistId: perfil.id })),
    });
  }

  process.stdout.write(
    [
      '',
      `Igreja:        ${church.name} (/${church.slug})`,
      `Beneficiarios: ${igreja.name}, ${coro.name}`,
      `Catalogo:      ${todos.length} artigos`,
      `Psicologos:    ${PSICOLOGOS.length} registados`,
      `               ${PRODUTOS.length} loja · ${DIGITAIS.length} digital · ${EVENTOS.length} eventos · ${CURSOS.length} cursos`,
      '',
      'Contas de teste (a mesma palavra-passe em todas):',
      ...contas.map((c) => `  ${c.email.padEnd(24)} ${c.role}`),
      ...PSICOLOGOS.map(
        (p) =>
          `  ${p.email.padEnd(24)} THERAPIST (${p.priceCents === 0 ? 'voluntario' : `${p.priceCents / 100} MT`})`,
      ),
      `  palavra-passe: ${SENHA_DEMO}`,
      '',
    ].join('\n'),
  );
}

main()
  .catch((error: unknown) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
