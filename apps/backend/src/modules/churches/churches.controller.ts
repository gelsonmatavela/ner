import { created, ok, route } from '../../http/handler.js';
import {
  churchIdParamSchema,
  churchSlugParamSchema,
  createChurchSchema,
  listChurchesQuerySchema,
} from './churches.schemas.js';
import { createChurch, getChurchById, getChurchBySlug, listChurches } from './churches.service.js';

export const listChurchesController = route({ query: listChurchesQuerySchema }, async ({ query }) =>
  ok(await listChurches(query)),
);

export const getChurchController = route({ params: churchIdParamSchema }, async ({ params }) =>
  ok(await getChurchById(params.churchId)),
);

export const getChurchBySlugController = route(
  { params: churchSlugParamSchema },
  async ({ params }) => ok(await getChurchBySlug(params.slug)),
);

export const createChurchController = route({ body: createChurchSchema }, async ({ body }) => {
  const church = await createChurch(body);
  return created(church, `/v1/churches/${church.id}`);
});
