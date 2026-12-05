import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // process.env em vez de env('DATABASE_URL') de proposito: assim o
    // `prisma generate` do build (Docker, CI) corre sem base de dados.
    // Os comandos que falam com a BD continuam a exigir a variavel.
    url: process.env['DATABASE_URL'] ?? '',
  },
});
