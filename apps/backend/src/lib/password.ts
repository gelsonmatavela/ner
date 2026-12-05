/**
 * Palavras-passe.
 *
 * Usa `scrypt` do node:crypto -- que e memory-hard e faz parte do Node, sem
 * dependencias nativas para compilar em cada maquina e em cada imagem Docker.
 *
 * Formato guardado: `scrypt$N$r$p$<sal em base64>$<hash em base64>`
 *
 * Os parametros vao dentro do proprio hash de proposito: quando um dia forem
 * aumentados, as palavras-passe antigas continuam a validar com os parametros
 * com que foram criadas, e podem ser recriadas no proximo login.
 */
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

/**
 * N=2^16 leva cerca de 100 ms por verificacao num portatil. E lento de
 * proposito: e isso que torna caro tentar milhoes de palavras-passe a quem
 * roube a base de dados.
 */
const PARAMS = { N: 65_536, r: 8, p: 1 } as const;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
/** O scrypt precisa de ~128*N*r bytes; o limite por defeito do Node nao chega. */
const MAX_MEM = 128 * PARAMS.N * PARAMS.r * 2;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derived = await scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, {
    ...PARAMS,
    maxmem: MAX_MEM,
  });

  return [
    'scrypt',
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString('base64'),
    derived.toString('base64'),
  ].join('$');
}

/**
 * Nunca lanca excepcao: um hash corrompido na base de dados devolve `false`,
 * como uma palavra-passe errada. Uma excepcao aqui distinguiria uma conta com
 * dados estragados de uma palavra-passe errada, e isso e informacao a mais
 * para quem esta a tentar entrar.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const [, rawN, rawR, rawP, rawSalt, rawHash] = parts;
  const N = Number(rawN);
  const r = Number(rawR);
  const p = Number(rawP);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return false;

  try {
    const salt = Buffer.from(rawSalt!, 'base64');
    const expected = Buffer.from(rawHash!, 'base64');
    const derived = await scrypt(password.normalize('NFKC'), salt, expected.length, {
      N,
      r,
      p,
      maxmem: 128 * N * r * 2,
    });

    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Hash descartavel com o mesmo custo de uma verificacao a serio.
 *
 * Usado quando o email nao existe: sem isto, um login falhado por email
 * desconhecido responderia muito mais depressa do que um falhado por palavra-
 * passe errada, e esse intervalo diria a quem tenta quais os emails
 * registados.
 */
export async function burnPasswordTime(): Promise<void> {
  await verifyPassword('palavra-passe-que-nunca-existe', DUMMY_HASH);
}

/** Hash fixo de um valor sem significado, so para gastar o mesmo tempo. */
const DUMMY_HASH =
  'scrypt$65536$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' +
  'YWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWE=';
