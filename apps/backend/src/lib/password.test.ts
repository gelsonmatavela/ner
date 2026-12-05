import { describe, expect, it } from 'vitest';
import { burnPasswordTime, hashPassword, verifyPassword } from './password.js';

describe('palavras-passe', () => {
  it('aceita a palavra-passe certa', async () => {
    const hash = await hashPassword('uma-palavra-passe-boa');
    expect(await verifyPassword('uma-palavra-passe-boa', hash)).toBe(true);
  });

  it('recusa a palavra-passe errada', async () => {
    const hash = await hashPassword('uma-palavra-passe-boa');
    expect(await verifyPassword('uma-palavra-passe-bos', hash)).toBe(false);
  });

  it('gera hashes diferentes para a mesma palavra-passe', async () => {
    // Sal aleatorio: duas pessoas com a mesma palavra-passe nao ficam com o
    // mesmo hash, logo uma tabela pre-calculada nao serve de nada.
    const a = await hashPassword('a-mesma-palavra-passe');
    const b = await hashPassword('a-mesma-palavra-passe');
    expect(a).not.toBe(b);
    expect(await verifyPassword('a-mesma-palavra-passe', a)).toBe(true);
    expect(await verifyPassword('a-mesma-palavra-passe', b)).toBe(true);
  });

  it('guarda os parametros dentro do proprio hash', async () => {
    const hash = await hashPassword('x'.repeat(12));
    const [algoritmo, N, r, p] = hash.split('$');
    expect(algoritmo).toBe('scrypt');
    expect(Number(N)).toBeGreaterThanOrEqual(65_536);
    expect(Number(r)).toBe(8);
    expect(Number(p)).toBe(1);
  });

  it('nunca guarda a palavra-passe em claro', async () => {
    const hash = await hashPassword('palavra-secreta-do-pastor');
    expect(hash).not.toContain('palavra-secreta');
  });

  it('trata caracteres acentuados de forma estavel', async () => {
    // Normalizacao NFKC: "ã" escrito com um so ponto de codigo ou com dois
    // tem de dar o mesmo resultado, senao a pessoa fica fora da propria conta
    // consoante o teclado que usou.
    const hash = await hashPassword('coração-da-igreja');
    expect(await verifyPassword('coração-da-igreja'.normalize('NFC'), hash)).toBe(true);
  });

  it('devolve false em vez de rebentar com um hash corrompido', async () => {
    // Uma excepcao aqui distinguiria uma conta estragada de uma palavra-passe
    // errada -- informacao a mais para quem esta a tentar entrar.
    for (const lixo of ['', 'nao-e-um-hash', 'scrypt$x$y$z$a$b', 'bcrypt$1$2$3$4$5']) {
      expect(await verifyPassword('seja-o-que-for', lixo)).toBe(false);
    }
  });

  it('gasta tempo a verificar um email que nao existe', async () => {
    // Nao se mede a duracao (seria instavel em CI); prova-se que a funcao
    // existe e corre sem erro, que e o que o servico de login precisa.
    await expect(burnPasswordTime()).resolves.toBeUndefined();
  });
});
