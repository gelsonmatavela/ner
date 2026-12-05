import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../lib/errors.js';
import { hashPassword } from '../../lib/password.js';

/**
 * Testes das contas com o repositorio substituido.
 *
 * O que estes testes existem para provar:
 *   1. um login falhado nunca diz PORQUE falhou;
 *   2. a palavra-passe (e o hash) nunca saem em nenhuma resposta;
 *   3. o papel na igreja vem da base de dados, nunca do que o cliente afirma.
 */

const repository = vi.hoisted(() => ({
  findByEmail: vi.fn(),
  findById: vi.fn(),
  findByPhone: vi.fn(),
  findChurchBySlug: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  touchLastLogin: vi.fn(),
  findPasswordHash: vi.fn(),
}));

vi.mock('./auth.repository.js', () => ({ authRepository: repository }));

const { changePassword, login, refresh, register, updateProfile } = await import(
  './auth.service.js'
);
const { verifyAccessToken, verifyRefreshToken } = await import('../../lib/tokens.js');

const IGREJA = { id: 'church-1', slug: 'ner', name: 'Igreja NER', status: 'ACTIVE' };

function utilizador(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    name: 'Maria Chissano',
    email: 'maria@exemplo.mz',
    phone: '+258841234567',
    avatarUrl: null,
    passwordHash: 'por-definir',
    status: 'ACTIVE',
    isSuperAdmin: false,
    createdAt: new Date('2026-01-10T08:00:00.000Z'),
    memberships: [
      {
        churchId: IGREJA.id,
        role: 'MEMBER',
        church: { id: IGREJA.id, slug: IGREJA.slug, name: IGREJA.name },
      },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  repository.findByEmail.mockResolvedValue(null);
  repository.findByPhone.mockResolvedValue(null);
  repository.findChurchBySlug.mockResolvedValue(IGREJA);
  repository.touchLastLogin.mockResolvedValue(undefined);
  repository.create.mockImplementation((data: Record<string, unknown>) =>
    Promise.resolve(utilizador({ name: data['name'], email: data['email'], phone: data['phone'] ?? null })),
  );
});

// ---------------------------------------------------------------------- registo

describe('criar conta', () => {
  it('guarda a palavra-passe como hash e nunca em claro', async () => {
    await register({
      name: 'Maria Chissano',
      email: 'maria@exemplo.mz',
      password: 'palavra-passe-da-maria',
    });

    const dados = repository.create.mock.calls[0]?.[0] as { passwordHash: string };
    expect(dados.passwordHash).toMatch(/^scrypt\$/);
    expect(dados.passwordHash).not.toContain('palavra-passe-da-maria');
    expect(dados).not.toHaveProperty('password');
  });

  it('nao devolve o hash na resposta', async () => {
    const sessao = await register({
      name: 'Maria Chissano',
      email: 'maria@exemplo.mz',
      password: 'palavra-passe-da-maria',
    });

    expect(JSON.stringify(sessao)).not.toContain('scrypt$');
    expect(sessao.user).not.toHaveProperty('passwordHash');
  });

  it('normaliza o telemovel antes de guardar', async () => {
    await register({
      name: 'Maria Chissano',
      email: 'maria@exemplo.mz',
      password: 'palavra-passe-da-maria',
      phone: '84 123 4567',
    });

    const dados = repository.create.mock.calls[0]?.[0] as { phone: string };
    expect(dados.phone).toBe('+258841234567');
  });

  it('recusa um telemovel que nao e mocambicano', async () => {
    await expect(
      register({
        name: 'Maria Chissano',
        email: 'maria@exemplo.mz',
        password: 'palavra-passe-da-maria',
        phone: '911234567',
      }),
    ).rejects.toThrow(/invalido/);
  });

  it('recusa um email ja registado com uma mensagem util', async () => {
    repository.findByEmail.mockResolvedValue(utilizador());

    const erro = await register({
      name: 'Outra Maria',
      email: 'maria@exemplo.mz',
      password: 'outra-palavra-passe',
    }).catch((e: unknown) => e);

    expect((erro as AppError).status).toBe(409);
    expect((erro as AppError).message).toMatch(/entrar/);
  });

  it('entra sempre como MEMBER, nunca com o papel que o cliente pedir', async () => {
    await register({
      name: 'Maria Chissano',
      email: 'maria@exemplo.mz',
      password: 'palavra-passe-da-maria',
      churchSlug: 'ner',
    });

    const dados = repository.create.mock.calls[0]?.[0] as {
      memberships: { create: { role: string } };
    };
    expect(dados.memberships.create.role).toBe('MEMBER');
  });

  it('abre a sessao logo a seguir ao registo', async () => {
    const sessao = await register({
      name: 'Maria Chissano',
      email: 'maria@exemplo.mz',
      password: 'palavra-passe-da-maria',
    });

    expect(sessao.accessToken).toBeTruthy();
    expect(sessao.refreshToken).toBeTruthy();
    expect(sessao.expiresInSeconds).toBe(900);
  });
});

// ------------------------------------------------------------------------ login

describe('entrar', () => {
  beforeEach(async () => {
    repository.findByEmail.mockResolvedValue(
      utilizador({ passwordHash: await hashPassword('palavra-passe-da-maria') }),
    );
  });

  it('aceita as credenciais certas', async () => {
    const sessao = await login({ email: 'maria@exemplo.mz', password: 'palavra-passe-da-maria' });
    expect(sessao.user.email).toBe('maria@exemplo.mz');
  });

  it('diz exactamente o mesmo quando o email nao existe e quando a palavra-passe esta errada', async () => {
    const comPalavraErrada = (await login({
      email: 'maria@exemplo.mz',
      password: 'nao-e-esta',
    }).catch((e: unknown) => e)) as AppError;

    repository.findByEmail.mockResolvedValue(null);
    const comEmailDesconhecido = (await login({
      email: 'ninguem@exemplo.mz',
      password: 'nao-e-esta',
    }).catch((e: unknown) => e)) as AppError;

    // Mensagens diferentes diriam a quem tenta quais os emails registados.
    expect(comPalavraErrada.message).toBe(comEmailDesconhecido.message);
    expect(comPalavraErrada.status).toBe(401);
    expect(comEmailDesconhecido.status).toBe(401);
  });

  it('recusa uma conta bloqueada', async () => {
    repository.findByEmail.mockResolvedValue(
      utilizador({ status: 'BLOCKED', passwordHash: await hashPassword('palavra-passe-da-maria') }),
    );

    await expect(
      login({ email: 'maria@exemplo.mz', password: 'palavra-passe-da-maria' }),
    ).rejects.toThrow(/bloqueada/);
  });

  it('nao regista a entrada quando as credenciais estao erradas', async () => {
    await login({ email: 'maria@exemplo.mz', password: 'errada' }).catch(() => null);
    expect(repository.touchLastLogin).not.toHaveBeenCalled();
  });

  it('poe a igreja e o papel no token, lidos da base de dados', async () => {
    const sessao = await login({ email: 'maria@exemplo.mz', password: 'palavra-passe-da-maria' });
    const claims = await verifyAccessToken(sessao.accessToken);

    expect(claims.userId).toBe('user-1');
    expect(claims.churchId).toBe('church-1');
    expect(claims.role).toBe('MEMBER');
    expect(claims.isSuperAdmin).toBe(false);
  });
});

// -------------------------------------------------------------------- tokens

describe('tokens', () => {
  it('nao aceita um token de acesso onde se espera um de renovacao', async () => {
    repository.findByEmail.mockResolvedValue(
      utilizador({ passwordHash: await hashPassword('palavra-passe-da-maria') }),
    );
    const sessao = await login({ email: 'maria@exemplo.mz', password: 'palavra-passe-da-maria' });

    // Segredos e tipos diferentes: sem isto, um token de acesso roubado podia
    // esticar a sessao sozinho para sempre.
    await expect(verifyRefreshToken(sessao.accessToken)).rejects.toThrow(AppError);
    await expect(verifyAccessToken(sessao.refreshToken)).rejects.toThrow(AppError);
  });

  it('recusa um token adulterado', async () => {
    repository.findByEmail.mockResolvedValue(
      utilizador({ passwordHash: await hashPassword('palavra-passe-da-maria') }),
    );
    const sessao = await login({ email: 'maria@exemplo.mz', password: 'palavra-passe-da-maria' });

    const partes = sessao.accessToken.split('.');
    const adulterado = `${partes[0]}.${partes[1]}.${'A'.repeat(43)}`;
    await expect(verifyAccessToken(adulterado)).rejects.toThrow(/invalida/);
  });

  it('renova a sessao e recusa quem foi bloqueado entretanto', async () => {
    repository.findByEmail.mockResolvedValue(
      utilizador({ passwordHash: await hashPassword('palavra-passe-da-maria') }),
    );
    const sessao = await login({ email: 'maria@exemplo.mz', password: 'palavra-passe-da-maria' });

    repository.findById.mockResolvedValue(utilizador());
    const renovada = await refresh(sessao.refreshToken);
    expect(renovada.user.id).toBe('user-1');

    repository.findById.mockResolvedValue(utilizador({ status: 'BLOCKED' }));
    await expect(refresh(sessao.refreshToken)).rejects.toThrow(/invalida/);
  });
});

// -------------------------------------------------------------------- perfil

describe('perfil', () => {
  it('recusa trocar a palavra-passe sem a actual', async () => {
    repository.findPasswordHash.mockResolvedValue({
      passwordHash: await hashPassword('a-actual'),
    });

    await expect(
      changePassword('user-1', { currentPassword: 'nao-e-a-actual', newPassword: 'a-nova-boa' }),
    ).rejects.toThrow(/actual esta errada/);

    expect(repository.update).not.toHaveBeenCalled();
  });

  it('troca a palavra-passe com a actual certa', async () => {
    repository.findPasswordHash.mockResolvedValue({
      passwordHash: await hashPassword('a-actual'),
    });
    repository.update.mockResolvedValue(utilizador());

    await changePassword('user-1', { currentPassword: 'a-actual', newPassword: 'a-nova-boa' });

    const dados = repository.update.mock.calls[0]?.[1] as { passwordHash: string };
    expect(dados.passwordHash).toMatch(/^scrypt\$/);
  });

  it('recusa um telemovel ja usado por outra conta', async () => {
    repository.findByPhone.mockResolvedValue({ id: 'outro-user' });

    await expect(updateProfile('user-1', { phone: '84 123 4567' })).rejects.toThrow(/ja existe/i);
  });

  it('deixa o proprio dono manter o seu numero', async () => {
    repository.findByPhone.mockResolvedValue({ id: 'user-1' });
    repository.update.mockResolvedValue(utilizador());

    await expect(updateProfile('user-1', { phone: '84 123 4567' })).resolves.toBeTruthy();
  });
});
