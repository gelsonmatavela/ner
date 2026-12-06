import { created, ok, route } from '../../http/handler.js';
import {
  acceptUrgent,
  cancelAppointment,
  confirmAppointment,
  createAppointment,
  createTherapist,
  endSession,
  getAppointment,
  getClinicalNotes,
  getMyTherapistProfile,
  getTherapist,
  listMyAppointments,
  listTherapistAgenda,
  listTherapists,
  listUrgentQueue,
  saveClinicalNotes,
  startSession,
  updateTherapist,
} from './therapy.service.js';
import {
  appointmentParamSchema,
  cancelAppointmentSchema,
  churchScopedParamSchema,
  clinicalNotesSchema,
  confirmAppointmentSchema,
  createAppointmentSchema,
  createTherapistSchema,
  listAppointmentsQuerySchema,
  listTherapistsQuerySchema,
  therapistParamSchema,
  updateTherapistSchema,
} from './therapy.schemas.js';

function actorFrom(req: { auth?: Express.AuthContext }) {
  return { userId: req.auth?.userId, role: req.auth?.role };
}

/** Quem pode aprovar voluntarios: administracao da igreja, nao o proprio. */
function podeAprovar(req: { auth?: Express.AuthContext }): boolean {
  return req.auth?.isSuperAdmin === true || req.auth?.role === 'CHURCH_ADMIN';
}

// ------------------------------------------------------------- psicologos

export const listTherapistsController = route(
  { params: churchScopedParamSchema, query: listTherapistsQuerySchema },
  async ({ params, query }) => {
    const { data, total } = await listTherapists(params.churchId, query);
    return ok({
      data,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
        hasNext: query.page * query.pageSize < total,
        hasPrevious: query.page > 1,
      },
    });
  },
);

export const getTherapistController = route({ params: therapistParamSchema }, async ({ params }) =>
  ok(await getTherapist(params.churchId, params.therapistId)),
);

export const createTherapistController = route(
  { params: churchScopedParamSchema, body: createTherapistSchema },
  async ({ params, body }) => {
    const perfil = await createTherapist(params.churchId, body);
    return created(perfil, `/v1/churches/${params.churchId}/therapists/${perfil.id}`);
  },
);

export const updateTherapistController = route(
  { params: therapistParamSchema, body: updateTherapistSchema },
  async ({ params, body }, { req }) =>
    ok(
      await updateTherapist(
        params.churchId,
        params.therapistId,
        body,
        actorFrom(req),
        podeAprovar(req),
      ),
    ),
);

// -------------------------------------------------------------- marcacoes

export const createAppointmentController = route(
  { params: churchScopedParamSchema, body: createAppointmentSchema },
  async ({ params, body }, { req }) => {
    const marcacao = await createAppointment(params.churchId, body, actorFrom(req));
    return created(marcacao, `/v1/churches/${params.churchId}/appointments/${marcacao.id}`);
  },
);

export const getAppointmentController = route(
  { params: appointmentParamSchema },
  async ({ params }, { req }) =>
    ok(await getAppointment(params.churchId, params.appointmentId, actorFrom(req))),
);

export const myAppointmentsController = route(
  { params: churchScopedParamSchema, query: listAppointmentsQuerySchema },
  async ({ params, query }, { req }) => {
    const { data, total } = await listMyAppointments(params.churchId, query, actorFrom(req));
    return ok({
      data,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
        hasNext: query.page * query.pageSize < total,
        hasPrevious: query.page > 1,
      },
    });
  },
);

export const cancelAppointmentController = route(
  { params: appointmentParamSchema, body: cancelAppointmentSchema },
  async ({ params, body }, { req }) =>
    ok(await cancelAppointment(params.churchId, params.appointmentId, body.reason, actorFrom(req))),
);

// --------------------------------------------------------- area do psicologo

export const therapistAgendaController = route(
  { params: churchScopedParamSchema, query: listAppointmentsQuerySchema },
  async ({ params, query }, { req }) => {
    const { data, total } = await listTherapistAgenda(params.churchId, query, actorFrom(req));
    return ok({
      data,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
        hasNext: query.page * query.pageSize < total,
        hasPrevious: query.page > 1,
      },
    });
  },
);

/** Null quando quem pergunta nao e psicologo -- nao ter perfil nao e erro. */
export const myTherapistProfileController = route(
  { params: churchScopedParamSchema },
  async ({ params }, { req }) => ok(await getMyTherapistProfile(params.churchId, actorFrom(req))),
);

export const urgentQueueController = route(
  { params: churchScopedParamSchema },
  async ({ params }, { req }) => ok(await listUrgentQueue(params.churchId, actorFrom(req))),
);

export const acceptUrgentController = route(
  { params: appointmentParamSchema },
  async ({ params }, { req }) =>
    ok(await acceptUrgent(params.churchId, params.appointmentId, actorFrom(req))),
);

export const confirmAppointmentController = route(
  { params: appointmentParamSchema, body: confirmAppointmentSchema },
  async ({ params, body }, { req }) =>
    ok(
      await confirmAppointment(
        params.churchId,
        params.appointmentId,
        body.scheduledFor,
        actorFrom(req),
      ),
    ),
);

export const startSessionController = route(
  { params: appointmentParamSchema },
  async ({ params }, { req }) =>
    ok(await startSession(params.churchId, params.appointmentId, actorFrom(req))),
);

export const endSessionController = route(
  { params: appointmentParamSchema },
  async ({ params }, { req }) =>
    ok(await endSession(params.churchId, params.appointmentId, actorFrom(req))),
);

export const getClinicalNotesController = route(
  { params: appointmentParamSchema },
  async ({ params }, { req }) =>
    ok(await getClinicalNotes(params.churchId, params.appointmentId, actorFrom(req))),
);

export const saveClinicalNotesController = route(
  { params: appointmentParamSchema, body: clinicalNotesSchema },
  async ({ params, body }, { req }) =>
    ok(
      await saveClinicalNotes(
        params.churchId,
        params.appointmentId,
        body.clinicalNotes,
        actorFrom(req),
      ),
    ),
);
