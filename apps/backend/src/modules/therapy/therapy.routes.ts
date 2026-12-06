import { Router } from 'express';
import { authenticate, requireRole } from '../../http/middlewares/authenticate.js';
import { resolveChurch } from '../../http/middlewares/resolve-church.js';
import {
  acceptUrgentController,
  cancelAppointmentController,
  confirmAppointmentController,
  createAppointmentController,
  createTherapistController,
  endSessionController,
  getAppointmentController,
  getClinicalNotesController,
  getTherapistController,
  myAppointmentsController,
  myTherapistProfileController,
  saveClinicalNotesController,
  startSessionController,
  therapistAgendaController,
  updateTherapistController,
  urgentQueueController,
} from './therapy.controller.js';
import { listTherapistsController } from './therapy.controller.js';

/**
 * Rotas da seccao de terapia.
 *
 * A fronteira que importa esta na primeira linha de cada bloco:
 *
 *   publico        quem atende e o que faz -- para quem ainda nao decidiu pedir
 *   autenticado    pedir ajuda e acompanhar o proprio pedido
 *   psicologo      a fila de urgencias, a agenda e as notas
 *   administracao  aprovar voluntarios
 *
 * O que nao existe aqui e tao importante como o que existe: nao ha rota
 * nenhuma que de a administracao da igreja acesso ao motivo de um pedido ou as
 * notas clinicas. Ver o cabecalho de `therapy.service.ts`.
 */
export const therapyRouter = Router();

therapyRouter.use('/churches/:churchId', resolveChurch);

const administracao = [authenticate, requireRole('CHURCH_ADMIN')] as const;

// ------------------------------------------------------------------ publico
//
// Quem procura ajuda precisa de ver quem atende ANTES de ter conta. Obrigar a
// registo para olhar para a lista afastaria exactamente quem mais hesita.
therapyRouter.get('/churches/:churchId/therapists', listTherapistsController);
therapyRouter.get('/churches/:churchId/therapists/:therapistId', getTherapistController);

// -------------------------------------------------------------- autenticado
//
// A partir daqui exige-se conta: um atendimento tem de poder ser retomado, e
// quem atende precisa de saber com quem fala.
therapyRouter.post('/churches/:churchId/appointments', authenticate, createAppointmentController);
therapyRouter.get('/churches/:churchId/me/appointments', authenticate, myAppointmentsController);
therapyRouter.get(
  '/churches/:churchId/appointments/:appointmentId',
  authenticate,
  getAppointmentController,
);
therapyRouter.post(
  '/churches/:churchId/appointments/:appointmentId/cancel',
  authenticate,
  cancelAppointmentController,
);

// ---------------------------------------------------------------- psicologo
//
// Sem requireRole: ser psicologo nao e um papel que se herda por hierarquia --
// um CHURCH_ADMIN nao passa a poder atender por ser administrador. O servico
// exige um TherapistProfile ACTIVE (ver `exigirPsicologo`).
therapyRouter.get('/churches/:churchId/therapy/me', authenticate, myTherapistProfileController);
therapyRouter.get('/churches/:churchId/therapy/queue', authenticate, urgentQueueController);
therapyRouter.get('/churches/:churchId/therapy/agenda', authenticate, therapistAgendaController);
therapyRouter.post(
  '/churches/:churchId/appointments/:appointmentId/accept',
  authenticate,
  acceptUrgentController,
);
therapyRouter.post(
  '/churches/:churchId/appointments/:appointmentId/confirm',
  authenticate,
  confirmAppointmentController,
);
therapyRouter.post(
  '/churches/:churchId/appointments/:appointmentId/start',
  authenticate,
  startSessionController,
);
therapyRouter.post(
  '/churches/:churchId/appointments/:appointmentId/end',
  authenticate,
  endSessionController,
);
therapyRouter.get(
  '/churches/:churchId/appointments/:appointmentId/notes',
  authenticate,
  getClinicalNotesController,
);
therapyRouter.put(
  '/churches/:churchId/appointments/:appointmentId/notes',
  authenticate,
  saveClinicalNotesController,
);

// ------------------------------------------------------------ administracao
therapyRouter.post('/churches/:churchId/therapists', ...administracao, createTherapistController);
// Sem requireRole: o proprio psicologo edita o seu perfil e a administracao
// edita qualquer um. Quem pode mexer em que campo decide-se no servico.
therapyRouter.patch(
  '/churches/:churchId/therapists/:therapistId',
  authenticate,
  updateTherapistController,
);
