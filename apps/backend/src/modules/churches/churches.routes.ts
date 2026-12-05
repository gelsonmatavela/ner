import { Router } from 'express';
import {
  createChurchController,
  getChurchBySlugController,
  getChurchController,
  listChurchesController,
} from './churches.controller.js';

export const churchesRouter: Router = Router();

// AVISO (fase 2): estas rotas ainda nao tem autenticacao. Quando o modulo de
// auth existir, listar/criar passam a exigir SUPER_ADMIN e o acesso por id
// passa a exigir membership na igreja. O lookup por slug fica publico (a
// Platform precisa dele para renderizar /[igreja]).
churchesRouter.get('/churches', listChurchesController);
churchesRouter.post('/churches', createChurchController);
churchesRouter.get('/churches/slug/:slug', getChurchBySlugController);
churchesRouter.get('/churches/:churchId', getChurchController);
