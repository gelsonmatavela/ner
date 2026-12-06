/**
 * Acesso a dados da terapia. Unico ficheiro do modulo que conhece o Prisma.
 *
 * Como em todo o esquema, nenhuma consulta corre sem filtrar por churchId.
 */
import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';

export const therapistInclude = {
  availability: { orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }] },
} satisfies Prisma.TherapistProfileInclude;

export type TherapistWithAvailability = Prisma.TherapistProfileGetPayload<{
  include: typeof therapistInclude;
}>;

export const appointmentInclude = {
  therapist: { select: { id: true, displayName: true, photoUrl: true } },
  // So o que o ecra precisa para decidir se ainda ha algo a pagar. Nao traz o
  // detalhe da encomenda: quem o quiser usa o modulo de receitas.
  order: { select: { id: true, status: true, totalCents: true } },
} satisfies Prisma.AppointmentInclude;

export type AppointmentWithTherapist = Prisma.AppointmentGetPayload<{
  include: typeof appointmentInclude;
}>;

export const therapyRepository = {
  // ------------------------------------------------------------- psicologos

  async findTherapists(
    churchId: string,
    where: Prisma.TherapistProfileWhereInput,
    skip: number,
    take: number,
  ) {
    const filtro: Prisma.TherapistProfileWhereInput = { ...where, churchId, deletedAt: null };

    const [data, total] = await Promise.all([
      prisma.therapistProfile.findMany({
        where: filtro,
        include: therapistInclude,
        // De servico primeiro: quem procura ajuda agora quer ver quem esta la
        // agora, nao a ordem alfabetica.
        orderBy: [{ onDuty: 'desc' }, { displayName: 'asc' }],
        skip,
        take,
      }),
      prisma.therapistProfile.count({ where: filtro }),
    ]);

    return { data, total };
  },

  findTherapistById(churchId: string, therapistId: string) {
    return prisma.therapistProfile.findFirst({
      where: { id: therapistId, churchId, deletedAt: null },
      include: therapistInclude,
    });
  },

  findTherapistByUser(churchId: string, userId: string) {
    return prisma.therapistProfile.findFirst({
      where: { churchId, userId, deletedAt: null },
      include: therapistInclude,
    });
  },

  createTherapist(data: Prisma.TherapistProfileCreateInput) {
    return prisma.therapistProfile.create({ data, include: therapistInclude });
  },

  updateTherapist(id: string, data: Prisma.TherapistProfileUpdateInput) {
    return prisma.therapistProfile.update({ where: { id }, data, include: therapistInclude });
  },

  /** Substitui a agenda toda de uma vez: e mais simples de raciocinar. */
  async replaceAvailability(
    therapistId: string,
    janelas: { weekday: number; startMinute: number; endMinute: number }[],
  ) {
    await prisma.$transaction([
      prisma.therapistAvailability.deleteMany({ where: { therapistId } }),
      prisma.therapistAvailability.createMany({
        data: janelas.map((janela) => ({ ...janela, therapistId })),
      }),
    ]);
  },

  // -------------------------------------------------------------- marcacoes

  findAppointmentById(churchId: string, appointmentId: string) {
    return prisma.appointment.findFirst({
      where: { id: appointmentId, churchId, deletedAt: null },
      include: appointmentInclude,
    });
  },

  async findAppointments(
    churchId: string,
    where: Prisma.AppointmentWhereInput,
    skip: number,
    take: number,
  ) {
    const filtro: Prisma.AppointmentWhereInput = { ...where, churchId, deletedAt: null };

    const [data, total] = await Promise.all([
      prisma.appointment.findMany({
        where: filtro,
        include: appointmentInclude,
        orderBy: [{ createdAt: 'desc' }],
        skip,
        take,
      }),
      prisma.appointment.count({ where: filtro }),
    ]);

    return { data, total };
  },

  createAppointment(data: Prisma.AppointmentCreateInput) {
    return prisma.appointment.create({ data, include: appointmentInclude });
  },

  updateAppointment(id: string, data: Prisma.AppointmentUpdateInput) {
    return prisma.appointment.update({ where: { id }, data, include: appointmentInclude });
  },

  /** A fila que os psicologos de servico veem: urgencias por assumir. */
  findUrgentQueue(churchId: string) {
    return prisma.appointment.findMany({
      where: {
        churchId,
        deletedAt: null,
        kind: 'URGENT',
        status: 'REQUESTED',
        therapistId: null,
      },
      // Quem espera ha mais tempo aparece primeiro.
      orderBy: { createdAt: 'asc' },
      include: { patient: { select: { name: true } } },
      take: 50,
    });
  },

  /**
   * Atribui uma urgencia a um psicologo -- e so a UM.
   *
   * O `updateMany` com o estado esperado na clausula WHERE e o que torna isto
   * seguro: dois psicologos a carregar em "aceitar" no mesmo instante geram
   * dois UPDATEs, mas o segundo encontra `therapistId` ja preenchido e afecta
   * zero linhas. Quem recebe `count: 0` ficou em segundo lugar.
   *
   * Ler primeiro e escrever depois deixaria uma janela entre as duas coisas.
   */
  async claimUrgent(churchId: string, appointmentId: string, therapistId: string, agora: Date) {
    const { count } = await prisma.appointment.updateMany({
      where: {
        id: appointmentId,
        churchId,
        deletedAt: null,
        kind: 'URGENT',
        status: 'REQUESTED',
        therapistId: null,
      },
      data: { therapistId, status: 'ACCEPTED', acceptedAt: agora },
    });

    return count === 1;
  },

  /** Marca como expiradas as urgencias que ninguem assumiu. */
  expireUrgentOlderThan(churchId: string, limite: Date) {
    return prisma.appointment.updateMany({
      where: {
        churchId,
        deletedAt: null,
        kind: 'URGENT',
        status: 'REQUESTED',
        therapistId: null,
        createdAt: { lt: limite },
      },
      data: { status: 'EXPIRED' },
    });
  },

  /** Choques de agenda do psicologo numa janela de tempo. */
  countOverlapping(therapistId: string, inicio: Date, fim: Date) {
    return prisma.appointment.count({
      where: {
        therapistId,
        deletedAt: null,
        status: { in: ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'] },
        scheduledFor: { gte: inicio, lt: fim },
      },
    });
  },
};
