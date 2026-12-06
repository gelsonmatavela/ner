import { randomBytes } from 'node:crypto';
import type { Role } from '@igreja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { conflict, forbidden, notFound, unauthenticated } from '../../lib/errors.js';
import { createServiceOrder } from '../revenue/revenue.service.js';
import {
  appointmentInclude,
  therapyRepository,
  type AppointmentWithTherapist,
  type TherapistWithAvailability,
} from './therapy.repository.js';
import type {
  AppointmentDto,
  CreateAppointmentInput,
  CreateTherapistInput,
  ListAppointmentsQuery,
  ListTherapistsQuery,
  TherapistDto,
  UpdateTherapistInput,
  UrgentQueueItemDto,
} from './therapy.schemas.js';

/**
 * Regras da seccao de terapia.
 *
 * Este modulo guarda a coisa mais sensivel do sistema: porque e que alguem
 * pediu ajuda. Tudo o resto -- quanto custou um bilhete, quem doou -- e banal
 * ao lado disto. Daqui vem tres decisoes que atravessam o ficheiro:
 *
 *  1. O MOTIVO E DE DUAS PESSOAS. O paciente e o psicologo que o atende. Um
 *     CHURCH_ADMIN gere a seccao -- aprova voluntarios, ve numeros -- mas nao
 *     le o que as pessoas escreveram. Ser administrador da igreja nao e
 *     autorizacao clinica.
 *  2. AS NOTAS CLINICAS NUNCA SAEM PARA O PACIENTE. Sao o caderno do
 *     psicologo. Nao ha um unico caminho de leitura que as devolva a quem pediu
 *     ajuda -- nem sequer no seu proprio pedido.
 *  3. A FILA DE URGENCIAS NAO MOSTRA O MOTIVO. Enquanto ninguem assumir o
 *     caso, o texto nao circula por todos os voluntarios de servico. Quem
 *     aceita, passa a ler.
 *
 * Nenhuma destas tres e evidente a ler uma rota isolada, e por isso estao aqui
 * escritas.
 */

/** Quem esta a fazer o pedido. Sem sessao, `userId` vem indefinido. */
export interface Actor {
  userId?: string | undefined;
  role?: Role | undefined;
}

/** Ao fim disto, uma urgencia que ninguem assumiu deixa de esperar. */
const URGENT_TTL_MINUTES = 120;

function buildReference(): string {
  const ano = new Date().getFullYear();
  const sufixo = randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  return `TER-${ano}-${sufixo}`;
}

/**
 * Nome da sala de video.
 *
 * 32 hex de entropia e nao o id da marcacao: o Jitsi trata o nome da sala como
 * a unica fechadura: quem souber o nome entra. Um id sequencial ou adivinhavel
 * poria um terceiro dentro de uma consulta.
 */
function buildVideoRoom(): string {
  return `ner-${randomBytes(16).toString('hex')}`;
}

function toIso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

// ------------------------------------------------------------------ mapeadores

function toTherapistDto(perfil: TherapistWithAvailability): TherapistDto {
  return {
    id: perfil.id,
    displayName: perfil.displayName,
    headline: perfil.headline,
    bio: perfil.bio,
    photoUrl: perfil.photoUrl,
    licenseRef: perfil.licenseRef,
    specialties: perfil.specialties,
    languages: perfil.languages,
    sessionMinutes: perfil.sessionMinutes,
    priceCents: perfil.priceCents,
    currency: 'MZN',
    acceptsUrgent: perfil.acceptsUrgent,
    // Pausado ou inactivo nunca aparece "de servico", mesmo que o psicologo
    // tenha deixado o botao ligado.
    onDuty: perfil.onDuty && perfil.status === 'ACTIVE',
    availability: perfil.availability.map((janela) => ({
      weekday: janela.weekday,
      startMinute: janela.startMinute,
      endMinute: janela.endMinute,
    })),
  };
}

/**
 * A marcacao como sai da API.
 *
 * `clinicalNotes` nao aparece aqui, e nao e por esquecimento: nao existe DTO
 * nenhum que as leve. Quem as quiser ler usa `getClinicalNotes`, que verifica
 * ser o psicologo atribuido.
 *
 * A sala de video so e revelada quando a sessao esta mesmo a acontecer -- ver
 * `podeEntrarNaSala`. Um link que vive na resposta desde o dia da marcacao e
 * um link que anda a circular dias antes de ser preciso.
 */
function toAppointmentDto(marcacao: AppointmentWithTherapist, agora = new Date()): AppointmentDto {
  return {
    id: marcacao.id,
    reference: marcacao.reference,
    kind: marcacao.kind,
    status: marcacao.status,
    reason: marcacao.reason,
    scheduledFor: toIso(marcacao.scheduledFor),
    durationMinutes: marcacao.durationMinutes,
    priceCents: marcacao.order?.totalCents ?? 0,
    // So aponta para a encomenda enquanto houver mesmo o que pagar. Depois de
    // confirmada, mandar a pessoa de volta ao ecra de pagamento era convida-la
    // a pagar duas vezes.
    orderId: marcacao.order && marcacao.order.status === 'PENDING' ? marcacao.order.id : null,
    videoRoom: podeEntrarNaSala(marcacao, agora) ? marcacao.videoRoom : null,
    therapist: marcacao.therapist
      ? {
          id: marcacao.therapist.id,
          displayName: marcacao.therapist.displayName,
          photoUrl: marcacao.therapist.photoUrl,
        }
      : null,
    cancelReason: marcacao.cancelReason,
    createdAt: marcacao.createdAt.toISOString(),
    acceptedAt: toIso(marcacao.acceptedAt),
  };
}

/** A sala abre 10 minutos antes da hora e fecha quando a sessao termina. */
function podeEntrarNaSala(marcacao: AppointmentWithTherapist, agora: Date): boolean {
  if (!marcacao.videoRoom) return false;
  if (marcacao.status === 'IN_PROGRESS') return true;
  if (marcacao.status !== 'CONFIRMED') return false;
  if (!marcacao.scheduledFor) return false;

  const abertura = marcacao.scheduledFor.getTime() - 10 * 60_000;
  const fecho = marcacao.scheduledFor.getTime() + marcacao.durationMinutes * 60_000;
  const instante = agora.getTime();

  return instante >= abertura && instante <= fecho;
}

// ----------------------------------------------------------------- psicologos

/**
 * A lista publica.
 *
 * So devolve quem esta ACTIVE: um voluntario por aprovar ou em pausa nao
 * aparece no site, e assim nao recebe pedidos que nao pode atender.
 */
export async function listTherapists(
  churchId: string,
  query: ListTherapistsQuery,
): Promise<{ data: TherapistDto[]; total: number }> {
  const where: Prisma.TherapistProfileWhereInput = { status: 'ACTIVE' };

  if (query.specialty) where.specialties = { has: query.specialty };
  if (query.language) where.languages = { has: query.language };
  if (query.onDuty) {
    where.onDuty = true;
    where.acceptsUrgent = true;
  }

  const { data, total } = await therapyRepository.findTherapists(
    churchId,
    where,
    (query.page - 1) * query.pageSize,
    query.pageSize,
  );

  return { data: data.map(toTherapistDto), total };
}

export async function getTherapist(churchId: string, therapistId: string): Promise<TherapistDto> {
  const perfil = await therapyRepository.findTherapistById(churchId, therapistId);
  if (!perfil || perfil.status !== 'ACTIVE') {
    throw notFound('Psicologo', 'Este psicologo nao esta disponivel.');
  }
  return toTherapistDto(perfil);
}

/** Aprovar e gerir voluntarios e trabalho da administracao da igreja. */
export async function createTherapist(
  churchId: string,
  input: CreateTherapistInput,
): Promise<TherapistDto> {
  const existente = await therapyRepository.findTherapistByUser(churchId, input.userId);
  if (existente) throw conflict('Esta pessoa ja tem perfil de psicologo nesta igreja.');

  const perfil = await therapyRepository.createTherapist({
    church: { connect: { id: churchId } },
    user: { connect: { id: input.userId } },
    displayName: input.displayName,
    headline: input.headline ?? null,
    bio: input.bio ?? null,
    photoUrl: input.photoUrl ?? null,
    licenseRef: input.licenseRef ?? null,
    specialties: input.specialties,
    languages: input.languages,
    acceptsUrgent: input.acceptsUrgent,
    sessionMinutes: input.sessionMinutes,
    priceCents: input.priceCents,
  });

  return toTherapistDto(perfil);
}

/**
 * Actualiza o perfil.
 *
 * O proprio psicologo mexe no que e dele (biografia, agenda, estar de
 * servico); so a administracao muda o `status`, que e o que decide se aparece
 * no site. Caso contrario um voluntario aprovava-se a si mesmo.
 */
export async function updateTherapist(
  churchId: string,
  therapistId: string,
  input: UpdateTherapistInput,
  actor: Actor,
  podeAprovar: boolean,
): Promise<TherapistDto> {
  const perfil = await therapyRepository.findTherapistById(churchId, therapistId);
  if (!perfil) throw notFound('Psicologo');

  const eOProprio = Boolean(actor.userId) && perfil.userId === actor.userId;
  if (!eOProprio && !podeAprovar) throw forbidden('Este perfil nao e seu.');

  if (input.status !== undefined && !podeAprovar) {
    throw forbidden('Só a administracao da igreja aprova ou suspende voluntarios.');
  }

  const data: Prisma.TherapistProfileUpdateInput = {};
  if (input.displayName !== undefined) data.displayName = input.displayName;
  if (input.headline !== undefined) data.headline = input.headline;
  if (input.bio !== undefined) data.bio = input.bio;
  if (input.photoUrl !== undefined) data.photoUrl = input.photoUrl;
  if (input.licenseRef !== undefined) data.licenseRef = input.licenseRef;
  if (input.specialties !== undefined) data.specialties = input.specialties;
  if (input.languages !== undefined) data.languages = input.languages;
  if (input.acceptsUrgent !== undefined) data.acceptsUrgent = input.acceptsUrgent;
  if (input.sessionMinutes !== undefined) data.sessionMinutes = input.sessionMinutes;
  if (input.priceCents !== undefined) data.priceCents = input.priceCents;
  if (input.onDuty !== undefined) data.onDuty = input.onDuty;
  if (input.status !== undefined) data.status = input.status;

  if (input.availability) {
    await therapyRepository.replaceAvailability(therapistId, input.availability);
  }

  const actualizado = await therapyRepository.updateTherapist(therapistId, data);
  return toTherapistDto(actualizado);
}

/**
 * O meu perfil de psicologo.
 *
 * E o que diz a plataforma se esta pessoa tem area de atendimento. Devolve
 * null -- e nao um erro -- quando nao tem: nao ter perfil e uma resposta
 * legitima para a maioria de quem entra no site.
 *
 * Ao contrario da listagem publica, aceita perfis PENDING e PAUSED: um
 * voluntario a espera de aprovacao tem de poder ver o seu proprio estado em
 * vez de bater num 404 sem explicacao.
 */
export async function getMyTherapistProfile(
  churchId: string,
  actor: Actor,
): Promise<(TherapistDto & { status: string }) | null> {
  if (!actor.userId) throw unauthenticated();

  const perfil = await therapyRepository.findTherapistByUser(churchId, actor.userId);
  if (!perfil) return null;

  return { ...toTherapistDto(perfil), status: perfil.status };
}

// ------------------------------------------------------------------ marcacoes

/**
 * Pedir atendimento. Exige conta -- nao ha atendimento anonimo.
 *
 * Nao e burocracia: um atendimento tem de poder ser retomado, e quem atende
 * precisa de saber com quem fala. Ao contrario da doacao, que pode e deve
 * poder ser anonima.
 */
export async function createAppointment(
  churchId: string,
  input: CreateAppointmentInput,
  actor: Actor,
): Promise<AppointmentDto> {
  if (!actor.userId) throw unauthenticated('Entre na sua conta para pedir atendimento.');

  const dados: Prisma.AppointmentCreateInput = {
    church: { connect: { id: churchId } },
    patient: { connect: { id: actor.userId } },
    reference: buildReference(),
    kind: input.kind,
    reason: input.reason ?? null,
    status: 'REQUESTED',
  };

  if (input.kind === 'URGENT') {
    // Sem psicologo e sem hora: fica na fila ate alguem de servico assumir.
    return toAppointmentDto(await therapyRepository.createAppointment(dados));
  }

  const perfil = await therapyRepository.findTherapistById(churchId, input.therapistId as string);
  if (!perfil || perfil.status !== 'ACTIVE') {
    throw notFound('Psicologo', 'Este psicologo nao esta disponivel.');
  }

  const inicio = new Date(input.scheduledFor as string);
  if (inicio.getTime() <= Date.now()) {
    throw conflict('Escolha uma hora no futuro.');
  }

  const fim = new Date(inicio.getTime() + perfil.sessionMinutes * 60_000);
  const choques = await therapyRepository.countOverlapping(perfil.id, inicio, fim);
  if (choques > 0) throw conflict('Esta hora ja esta ocupada. Escolha outra.');

  dados.therapist = { connect: { id: perfil.id } };
  dados.scheduledFor = inicio;
  dados.durationMinutes = perfil.sessionMinutes;
  // Numa marcacao normal o psicologo ja esta escolhido: nasce ACCEPTED, a
  // espera de ele confirmar a hora.
  dados.status = 'ACCEPTED';

  /*
   * O preco vem do PERFIL do psicologo, nunca do formulario -- a mesma regra
   * que vale para o catalogo. Quem cobra zero e voluntario e nao gera
   * encomenda nenhuma: a consulta segue sem passar pelo ecra de pagamento.
   *
   * A marcacao fica criada mesmo antes de o pagamento entrar. E deliberado:
   * perder a hora escolhida porque a rede caiu a meio do M-Pesa seria pior do
   * que ter uma marcacao por pagar, que o psicologo ve e pode cancelar.
   */
  const encomenda = await createServiceOrder(churchId, {
    description: `Consulta com ${perfil.displayName}`,
    amountCents: perfil.priceCents,
    buyerUserId: actor.userId,
  });

  if (encomenda) dados.order = { connect: { id: encomenda.id } };

  return toAppointmentDto(await therapyRepository.createAppointment(dados));
}

/**
 * O que esta pessoa pode ver desta marcacao.
 *
 * O paciente ve o seu pedido. O psicologo atribuido ve o que atende. Mais
 * ninguem -- e isso inclui o CHURCH_ADMIN, de proposito (ver o cabecalho).
 */
async function carregarComAcesso(
  churchId: string,
  appointmentId: string,
  actor: Actor,
): Promise<AppointmentWithTherapist> {
  if (!actor.userId) throw unauthenticated();

  const marcacao = await therapyRepository.findAppointmentById(churchId, appointmentId);
  if (!marcacao) throw notFound('Marcacao');

  if (marcacao.patientId === actor.userId) return marcacao;

  const perfil = await therapyRepository.findTherapistByUser(churchId, actor.userId);
  if (perfil && marcacao.therapistId === perfil.id) return marcacao;

  // 404 e nao 403: dizer "existe, mas nao e sua" ja confirma que aquela pessoa
  // tem uma marcacao de terapia.
  throw notFound('Marcacao');
}

export async function getAppointment(
  churchId: string,
  appointmentId: string,
  actor: Actor,
): Promise<AppointmentDto> {
  return toAppointmentDto(await carregarComAcesso(churchId, appointmentId, actor));
}

/** As marcacoes de quem pede: como paciente. */
export async function listMyAppointments(
  churchId: string,
  query: ListAppointmentsQuery,
  actor: Actor,
): Promise<{ data: AppointmentDto[]; total: number }> {
  if (!actor.userId) throw unauthenticated();

  const where: Prisma.AppointmentWhereInput = { patientId: actor.userId };
  if (query.status) where.status = query.status;

  const { data, total } = await therapyRepository.findAppointments(
    churchId,
    where,
    (query.page - 1) * query.pageSize,
    query.pageSize,
  );

  return { data: data.map((item) => toAppointmentDto(item)), total };
}

/** A agenda de quem atende. */
export async function listTherapistAgenda(
  churchId: string,
  query: ListAppointmentsQuery,
  actor: Actor,
): Promise<{ data: AppointmentDto[]; total: number }> {
  const perfil = await exigirPsicologo(churchId, actor);

  const where: Prisma.AppointmentWhereInput = { therapistId: perfil.id };
  if (query.status) where.status = query.status;

  const { data, total } = await therapyRepository.findAppointments(
    churchId,
    where,
    (query.page - 1) * query.pageSize,
    query.pageSize,
  );

  return { data: data.map((item) => toAppointmentDto(item)), total };
}

async function exigirPsicologo(churchId: string, actor: Actor): Promise<TherapistWithAvailability> {
  if (!actor.userId) throw unauthenticated();

  const perfil = await therapyRepository.findTherapistByUser(churchId, actor.userId);
  if (!perfil || perfil.status !== 'ACTIVE') {
    throw forbidden('Esta area e dos psicologos voluntarios aprovados.');
  }

  return perfil;
}

// ------------------------------------------------------------------ urgencias

/**
 * A fila de urgencias, para quem esta de servico.
 *
 * Expira primeiro o que ja nao faz sentido esperar: uma pessoa que pediu ajuda
 * ha tres horas e nao teve resposta nao deve continuar numa lista como se
 * estivesse a ser atendida. O que ela precisa, a esta altura, nao e desta fila.
 */
export async function listUrgentQueue(
  churchId: string,
  actor: Actor,
): Promise<UrgentQueueItemDto[]> {
  await exigirPsicologo(churchId, actor);

  const agora = new Date();
  await therapyRepository.expireUrgentOlderThan(
    churchId,
    new Date(agora.getTime() - URGENT_TTL_MINUTES * 60_000),
  );

  const fila = await therapyRepository.findUrgentQueue(churchId);

  return fila.map((pedido) => ({
    id: pedido.id,
    reference: pedido.reference,
    createdAt: pedido.createdAt.toISOString(),
    waitingMinutes: Math.max(
      0,
      Math.round((agora.getTime() - pedido.createdAt.getTime()) / 60_000),
    ),
    // So o primeiro nome: chega para tratar a pessoa por ela, sem a
    // identificar numa lista que varios voluntarios tem aberta.
    patientFirstName: pedido.patient.name.split(' ')[0] ?? pedido.patient.name,
  }));
}

/**
 * Assumir uma urgencia. O primeiro a chegar fica com ela.
 *
 * A corrida e resolvida na base de dados (ver `claimUrgent`), nao aqui: se
 * dois psicologos carregarem no mesmo instante, um recebe a marcacao e o outro
 * uma mensagem clara de que ja foi assumida.
 */
export async function acceptUrgent(
  churchId: string,
  appointmentId: string,
  actor: Actor,
): Promise<AppointmentDto> {
  const perfil = await exigirPsicologo(churchId, actor);
  if (!perfil.acceptsUrgent) throw forbidden('O seu perfil nao aceita pedidos urgentes.');

  const conseguiu = await therapyRepository.claimUrgent(
    churchId,
    appointmentId,
    perfil.id,
    new Date(),
  );

  if (!conseguiu) {
    throw conflict('Este pedido ja foi assumido por outro voluntario.');
  }

  const marcacao = await therapyRepository.findAppointmentById(churchId, appointmentId);
  if (!marcacao) throw notFound('Marcacao');

  return toAppointmentDto(marcacao);
}

// ------------------------------------------------------- ciclo de vida da sessao

/** O psicologo fecha a hora e a sala de video passa a existir. */
export async function confirmAppointment(
  churchId: string,
  appointmentId: string,
  scheduledFor: string,
  actor: Actor,
): Promise<AppointmentDto> {
  const perfil = await exigirPsicologo(churchId, actor);
  const marcacao = await therapyRepository.findAppointmentById(churchId, appointmentId);

  if (!marcacao || marcacao.therapistId !== perfil.id) throw notFound('Marcacao');
  if (marcacao.status !== 'ACCEPTED') {
    throw conflict('So uma marcacao aceite pode ser confirmada.');
  }

  const inicio = new Date(scheduledFor);
  const fim = new Date(inicio.getTime() + marcacao.durationMinutes * 60_000);

  const choques = await therapyRepository.countOverlapping(perfil.id, inicio, fim);
  if (choques > 0) throw conflict('Ja tem outra sessao a essa hora.');

  const actualizada = await therapyRepository.updateAppointment(appointmentId, {
    status: 'CONFIRMED',
    scheduledFor: inicio,
    videoRoom: marcacao.videoRoom ?? buildVideoRoom(),
  });

  return toAppointmentDto(actualizada);
}

export async function cancelAppointment(
  churchId: string,
  appointmentId: string,
  reason: string | undefined,
  actor: Actor,
): Promise<AppointmentDto> {
  const marcacao = await carregarComAcesso(churchId, appointmentId, actor);

  if (['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(marcacao.status)) {
    throw conflict('Esta marcacao ja esta fechada.');
  }

  const actualizada = await therapyRepository.updateAppointment(appointmentId, {
    status: 'CANCELLED',
    cancelledAt: new Date(),
    cancelledBy: actor.userId ?? null,
    cancelReason: reason ?? null,
  });

  return toAppointmentDto(actualizada);
}

/** Abre a sessao. Só o psicologo o faz -- e o sinal de que ele esta la. */
export async function startSession(
  churchId: string,
  appointmentId: string,
  actor: Actor,
): Promise<AppointmentDto> {
  const perfil = await exigirPsicologo(churchId, actor);
  const marcacao = await therapyRepository.findAppointmentById(churchId, appointmentId);

  if (!marcacao || marcacao.therapistId !== perfil.id) throw notFound('Marcacao');
  if (marcacao.status !== 'CONFIRMED') throw conflict('Esta marcacao nao esta confirmada.');

  const actualizada = await therapyRepository.updateAppointment(appointmentId, {
    status: 'IN_PROGRESS',
    startedAt: new Date(),
    videoRoom: marcacao.videoRoom ?? buildVideoRoom(),
  });

  return toAppointmentDto(actualizada);
}

export async function endSession(
  churchId: string,
  appointmentId: string,
  actor: Actor,
): Promise<AppointmentDto> {
  const perfil = await exigirPsicologo(churchId, actor);
  const marcacao = await therapyRepository.findAppointmentById(churchId, appointmentId);

  if (!marcacao || marcacao.therapistId !== perfil.id) throw notFound('Marcacao');

  const actualizada = await therapyRepository.updateAppointment(appointmentId, {
    status: 'COMPLETED',
    endedAt: new Date(),
    // A sala morre com a sessao: um nome de sala que sobrevive e uma porta
    // que fica aberta.
    videoRoom: null,
  });

  return toAppointmentDto(actualizada);
}

// ------------------------------------------------------------- notas clinicas

/**
 * As notas. So o psicologo que atende, nos dois sentidos.
 *
 * Nao ha caminho nenhum que as devolva ao paciente ou a administracao: nem
 * esta funcao, nem o `AppointmentDto`.
 */
export async function getClinicalNotes(
  churchId: string,
  appointmentId: string,
  actor: Actor,
): Promise<{ clinicalNotes: string }> {
  const perfil = await exigirPsicologo(churchId, actor);
  const marcacao = await therapyRepository.findAppointmentById(churchId, appointmentId);

  if (!marcacao || marcacao.therapistId !== perfil.id) throw notFound('Marcacao');

  return { clinicalNotes: marcacao.clinicalNotes ?? '' };
}

export async function saveClinicalNotes(
  churchId: string,
  appointmentId: string,
  clinicalNotes: string,
  actor: Actor,
): Promise<{ clinicalNotes: string }> {
  const perfil = await exigirPsicologo(churchId, actor);
  const marcacao = await therapyRepository.findAppointmentById(churchId, appointmentId);

  if (!marcacao || marcacao.therapistId !== perfil.id) throw notFound('Marcacao');

  await therapyRepository.updateAppointment(appointmentId, { clinicalNotes });
  return { clinicalNotes };
}

export { appointmentInclude };
