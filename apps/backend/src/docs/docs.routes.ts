import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { env } from '../config/env.js';
import { openApiDocument } from './openapi.js';

export const docsRouter: Router = Router();

if (env.SWAGGER_ENABLED) {
  // O JSON e a fonte do packages/api-client -- fica sempre antes da UI.
  docsRouter.get('/openapi.json', (_req, res) => {
    res.json(openApiDocument);
  });

  docsRouter.use('/', swaggerUi.serve);
  docsRouter.get(
    '/',
    swaggerUi.setup(openApiDocument, {
      customSiteTitle: 'Igreja Sustentavel API',
      swaggerOptions: { persistAuthorization: true, displayRequestDuration: true },
    }),
  );
}
