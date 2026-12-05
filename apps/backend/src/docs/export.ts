/**
 * Escreve o OpenAPI em apps/backend/openapi.json.
 *
 * E este ficheiro que o packages/api-client consome (`pnpm gen:api`), o que
 * permite gerar o cliente em CI sem ter a API a correr.
 */
import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openApiDocument } from './openapi.js';

const outputPath = resolve(dirname(fileURLToPath(import.meta.url)), '../../openapi.json');

await writeFile(outputPath, `${JSON.stringify(openApiDocument, null, 2)}\n`, 'utf8');
process.stdout.write(`OpenAPI escrito em ${outputPath}\n`);
