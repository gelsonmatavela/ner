import { created, ok, route } from '../../http/handler.js';
import { unauthenticated } from '../../lib/errors.js';
import {
  changePasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  updateProfileSchema,
} from './auth.schemas.js';
import {
  changePassword,
  getProfile,
  login,
  refresh,
  register,
  updateProfile,
} from './auth.service.js';

export const registerController = route({ body: registerSchema }, async ({ body }) =>
  created(await register(body)),
);

export const loginController = route({ body: loginSchema }, async ({ body }) =>
  ok(await login(body)),
);

export const refreshController = route({ body: refreshSchema }, async ({ body }) =>
  ok(await refresh(body.refreshToken)),
);

export const meController = route({}, async (_input, { req }) => {
  if (!req.auth) throw unauthenticated();
  return ok(await getProfile(req.auth.userId));
});

export const updateProfileController = route(
  { body: updateProfileSchema },
  async ({ body }, { req }) => {
    if (!req.auth) throw unauthenticated();
    return ok(await updateProfile(req.auth.userId, body));
  },
);

export const changePasswordController = route(
  { body: changePasswordSchema },
  async ({ body }, { req }) => {
    if (!req.auth) throw unauthenticated();
    return ok(await changePassword(req.auth.userId, body));
  },
);
