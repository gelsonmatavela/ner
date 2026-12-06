/**
 * Login do painel do simulador.
 *
 * Credenciais fixas, so para a demonstracao: o telemovel e publico, o painel
 * nao. Em servidor, trocar com SIMULADOR_EMAIL, SIMULADOR_SENHA e
 * SIMULADOR_SEGREDO no ambiente.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

export const EMAIL = process.env.SIMULADOR_EMAIL ?? 'painel@simulador.ner';
const SENHA = process.env.SIMULADOR_SENHA ?? 'Ner*0001#Demo';
const SEGREDO = process.env.SIMULADOR_SEGREDO ?? 'simulador-ner-segredo-de-teste-2026';

export const COOKIE = 'simulador_sessao';
const DURACAO_S = 12 * 60 * 60;

function igual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function assinar(valor: string) {
  return createHmac('sha256', SEGREDO).update(valor).digest('base64url');
}

export function credenciaisValidas(email: string, senha: string) {
  return igual(email.trim().toLowerCase(), EMAIL.toLowerCase()) && igual(senha, SENHA);
}

/** Cookie da sessao: validade e assinatura, sem nada guardado no servidor. */
export function cookieDeSessao(request: Request) {
  const expira = Math.floor(Date.now() / 1000) + DURACAO_S;
  const valor = `${expira}.${assinar(String(expira))}`;
  const seguro = new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  return `${COOKIE}=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DURACAO_S}${seguro ? '; Secure' : ''}`;
}

export const cookieDeSaida = `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

export function autenticado(request: Request) {
  const cookie = request.headers.get('cookie') ?? '';
  const valor = cookie
    .split(';')
    .map((parte) => parte.trim())
    .find((parte) => parte.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  if (!valor) return false;
  const [expira, assinatura] = valor.split('.');
  if (!expira || !assinatura || !igual(assinatura, assinar(expira))) return false;
  return Number(expira) > Date.now() / 1000;
}
