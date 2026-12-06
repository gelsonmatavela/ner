import { readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * As paginas do simulador sao HTML puro, fora do layout do site, e vivem fora
 * de public/ para o painel so ser servido depois do login.
 */
export async function pagina(nome: 'index' | 'painel' | 'entrar') {
  const html = await readFile(path.join(process.cwd(), 'src/simulador/paginas', `${nome}.html`), 'utf8');
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}
