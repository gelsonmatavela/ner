import { connection } from 'next/server';
import { pagina } from '@/simulador/paginas';

// So o telemovel: publico, para qualquer pessoa testar o *0001#.
export async function GET() {
  await connection();
  return pagina('index');
}
