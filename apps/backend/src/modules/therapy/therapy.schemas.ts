import { z } from 'zod';
import { idSchema, paginatedSchema, paginationQuerySchema } from '../../http/schemas.js';

/**
 * Schemas da seccao de terapia.
 *
 * A divisao que atravessa este ficheiro nao e tecnica, e de confidencialidade:
 *
 *   therapistPublicSchema   o que qualquer visitante do site pode ver
 *   appointmentSchema       o que o paciente ve do seu proprio pedido
 *   urgentQueueItemSchema   o que um psicologo de servico ve de um pedido que
 *                           ainda nao assumiu -- sem o motivo escrito
 *
 * Sao tres tipos de saida diferentes de proposito. Um unico schema com campos
 * opcionais obrigaria a lembrar de os limpar em cada rota, e um esquecimento
 * expoe o motivo pelo qual alguem pediu ajuda.
 */

export const THERAPIST_STATUSES = ['PENDING', 'ACTIVE', 'PAUSED', 'INACTIVE'] as const;
export const APPOINTMENT_KINDS = ['SCHEDULED', 'URGENT'] as const;
export const APPOINTMENT_STATUSES = [
  'REQUESTED',
  'ACCEPTED',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
  'EXPIRED',
] as const;

/** 0 = domingo ... 6 = sabado. */
const weekdaySchema = z.number().int().min(0).max(6);
/** Minutos desde a meia-noite, hora de Maputo. */
const minuteOfDaySchema = z
  .number()
  .int()
  .min(0)
  .max(24 * 60);

export const availabilityWindowSchema = z
  .object({
    weekday: weekdaySchema,
    startMinute: minuteOfDaySchema,
    endMinute: minuteOfDaySchema,
  })
  .refine((janela) => janela.endMinute > janela.startMinute, {
    message: 'A janela tem de acabar depois de comecar.',
    path: ['endMinute'],
  })
  .meta({ id: 'AvailabilityWindow', description: 'Janela semanal em que o psicologo atende.' });

// --------------------------------------------------------------- psicologo

/**
 * O perfil como aparece no site publico.
 *
 * Nao leva email nem telefone: quem quiser falar com o psicologo marca uma
 * consulta. Expor o contacto directo tirava a marcacao do sistema -- e com ela
 * o registo de quem pediu ajuda e quando.
 */
export const therapistPublicSchema = z
  .object({
    id: idSchema,
    displayName: z.string(),
    headline: z.string().nullable(),
    bio: z.string().nullable(),
    photoUrl: z.string().nullable(),
    licenseRef: z.string().nullable(),
    specialties: z.array(z.string()),
    languages: z.array(z.string()),
    sessionMinutes: z.number().int(),
    /** Quanto custa a sessao, em centavos. ZERO = nao se paga. */
    priceCents: z.number().int(),
    currency: z.string(),
    acceptsUrgent: z.boolean(),
    /** De servico neste momento. O site mostra-o como um sinal verde. */
    onDuty: z.boolean(),
    availability: z.array(availabilityWindowSchema),
  })
  .meta({ id: 'Therapist', description: 'Psicologo voluntario, como aparece no site.' });

export const therapistListSchema = paginatedSchema(therapistPublicSchema, 'TherapistList');

export const listTherapistsQuerySchema = paginationQuerySchema.extend({
  /** Filtra por uma especialidade concreta ("luto", "ansiedade"). */
  specialty: z.string().trim().min(1).max(40).optional(),
  language: z.string().trim().min(2).max(20).optional(),
  /** So os que aceitam urgencias e estao de servico agora. */
  onDuty: z.stringbool().optional(),
});

/**
 * O meu perfil, para a area do psicologo.
 *
 * Leva o `status` que a listagem publica esconde: um voluntario a espera de
 * aprovacao tem de poder ver o seu proprio estado, em vez de nao se encontrar
 * em lado nenhum e nao perceber porque.
 */
export const myTherapistSchema = therapistPublicSchema
  .extend({ status: z.enum(THERAPIST_STATUSES) })
  .meta({ id: 'MyTherapist', description: 'O perfil de quem atende, visto por ele proprio.' });

export const churchScopedParamSchema = z.object({ churchId: idSchema });

export const therapistParamSchema = z.object({
  churchId: idSchema,
  therapistId: idSchema,
});

export const createTherapistSchema = z
  .object({
    userId: idSchema,
    displayName: z.string().trim().min(2).max(120),
    headline: z.string().trim().max(160).optional(),
    bio: z.string().trim().max(4000).optional(),
    photoUrl: z.url().optional(),
    licenseRef: z.string().trim().max(60).optional(),
    specialties: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
    languages: z.array(z.string().trim().min(2).max(20)).max(8).default(['pt']),
    acceptsUrgent: z.boolean().default(false),
    sessionMinutes: z.number().int().min(15).max(180).default(50),
    /**
     * Preco da sessao em centavos, definido ao registar o psicologo.
     * Zero (o valor por omissao) = voluntario que nao cobra.
     */
    priceCents: z.number().int().min(0).max(1_000_000_00).default(0),
  })
  .meta({ id: 'CreateTherapist' });

export const updateTherapistSchema = createTherapistSchema
  .omit({ userId: true })
  .partial()
  .extend({
    status: z.enum(THERAPIST_STATUSES).optional(),
    onDuty: z.boolean().optional(),
    availability: z.array(availabilityWindowSchema).max(40).optional(),
  })
  .meta({ id: 'UpdateTherapist' });

// --------------------------------------------------------------- marcacoes

/**
 * O pedido, como o paciente o ve.
 *
 * Leva o `reason` porque foi ele proprio que o escreveu. As `clinicalNotes`
 * nunca saem para aqui -- nem por este schema, nem por nenhum outro que o
 * paciente alcance.
 */
export const appointmentSchema = z
  .object({
    id: idSchema,
    reference: z.string(),
    kind: z.enum(APPOINTMENT_KINDS),
    status: z.enum(APPOINTMENT_STATUSES),
    reason: z.string().nullable(),
    scheduledFor: z.iso.datetime().nullable(),
    durationMinutes: z.number().int(),
    /** Quanto custou. Zero quando o psicologo nao cobra. */
    priceCents: z.number().int(),
    /**
     * A encomenda a pagar. Null quando a consulta e gratuita OU ja esta paga
     * -- o ecra so manda pagar enquanto houver algo por liquidar.
     */
    orderId: idSchema.nullable(),
    /** So vem preenchido quando a sessao esta prestes a comecar ou a decorrer. */
    videoRoom: z.string().nullable(),
    therapist: therapistPublicSchema
      .pick({ id: true, displayName: true, photoUrl: true })
      .nullable(),
    cancelReason: z.string().nullable(),
    createdAt: z.iso.datetime(),
    acceptedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'Appointment', description: 'Um pedido de atendimento, do lado de quem o fez.' });

export const appointmentListSchema = paginatedSchema(appointmentSchema, 'AppointmentList');

export const appointmentParamSchema = z.object({
  churchId: idSchema,
  appointmentId: idSchema,
});

/**
 * O que um psicologo de servico ve da fila de urgencias.
 *
 * Deliberadamente SEM o motivo escrito pelo paciente: antes de alguem assumir
 * o caso, nao ha razao para o texto circular por todos os voluntarios de
 * servico. Quem aceita passa a ler o pedido inteiro.
 */
export const urgentQueueItemSchema = z
  .object({
    id: idSchema,
    reference: z.string(),
    createdAt: z.iso.datetime(),
    /** Ha quanto tempo espera. E o unico sinal de triagem que damos. */
    waitingMinutes: z.number().int(),
    patientFirstName: z.string(),
  })
  .meta({ id: 'UrgentQueueItem', description: 'Pedido urgente ainda por assumir.' });

export const createAppointmentSchema = z
  .object({
    kind: z.enum(APPOINTMENT_KINDS).default('SCHEDULED'),
    /** Obrigatorio numa marcacao normal; ignorado numa urgencia. */
    therapistId: idSchema.optional(),
    scheduledFor: z.iso.datetime().optional(),
    reason: z.string().trim().max(4000).optional(),
  })
  .refine((entrada) => entrada.kind === 'URGENT' || Boolean(entrada.therapistId), {
    message: 'Escolha o psicologo com quem quer falar.',
    path: ['therapistId'],
  })
  .refine((entrada) => entrada.kind === 'URGENT' || Boolean(entrada.scheduledFor), {
    message: 'Escolha o dia e a hora.',
    path: ['scheduledFor'],
  })
  .meta({ id: 'CreateAppointment' });

export const confirmAppointmentSchema = z
  .object({ scheduledFor: z.iso.datetime() })
  .meta({ id: 'ConfirmAppointment' });

export const cancelAppointmentSchema = z
  .object({ reason: z.string().trim().max(500).optional() })
  .meta({ id: 'CancelAppointment' });

export const clinicalNotesSchema = z
  .object({ clinicalNotes: z.string().trim().max(20_000) })
  .meta({ id: 'ClinicalNotes', description: 'Notas do psicologo. Nunca saem para o paciente.' });

export const listAppointmentsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(APPOINTMENT_STATUSES).optional(),
});

export type AvailabilityWindow = z.infer<typeof availabilityWindowSchema>;
export type TherapistDto = z.infer<typeof therapistPublicSchema>;
export type ListTherapistsQuery = z.infer<typeof listTherapistsQuerySchema>;
export type CreateTherapistInput = z.infer<typeof createTherapistSchema>;
export type UpdateTherapistInput = z.infer<typeof updateTherapistSchema>;
export type AppointmentDto = z.infer<typeof appointmentSchema>;
export type UrgentQueueItemDto = z.infer<typeof urgentQueueItemSchema>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type ListAppointmentsQuery = z.infer<typeof listAppointmentsQuerySchema>;
