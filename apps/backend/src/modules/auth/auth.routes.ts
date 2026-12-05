import { Router } from 'express';
import { authenticate } from '../../http/middlewares/authenticate.js';
import { authRateLimit } from '../../http/middlewares/rate-limit.js';
import {
  changePasswordController,
  loginController,
  meController,
  refreshController,
  registerController,
  updateProfileController,
} from './auth.controller.js';

export const authRouter: Router = Router();

// Limite apertado nas rotas que aceitam palavras-passe: sao estas que alguem
// tentaria forcar a repetir.
authRouter.post('/auth/register', authRateLimit, registerController);
authRouter.post('/auth/login', authRateLimit, loginController);
authRouter.post('/auth/refresh', refreshController);

authRouter.get('/auth/me', authenticate, meController);
authRouter.patch('/auth/me', authenticate, updateProfileController);
authRouter.post('/auth/change-password', authenticate, authRateLimit, changePasswordController);

/**
 * Nao ha `POST /auth/logout` no backend de proposito: os tokens sao sem
 * estado, por isso terminar sessao e apagar os cookies, e isso acontece no
 * servidor do Next. Um endpoint aqui nao invalidaria nada e daria a ideia
 * errada de que invalidava.
 */
