import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../lib/errors.js';

/**
 * Testes da seccao de terapia, com o repositorio substituido.
 *
 * Nao se testa o Prisma. Testa-se aquilo que este modulo existe para garantir,
 * que e confidencialidade e quem chega primeiro:
 *
 *   - a administracao da igreja NAO le o motivo nem as notas;
 *   - as notas clinicas nao saem para o paciente por caminho nenhum;
 *   - a fila de urgencias nao mostra o motivo a quem ainda nao assumiu;
 *   - duas pessoas a aceitar a mesma urgencia: so uma fica com ela;
 *   - o link da sala de video nao anda a circular dias antes da consulta.
 */

const repository = vi.hoisted(() => ({
  findTherapists: vi.fn(),
  findTherapistById: vi.fn(),
  findTherapistByUser: vi.fn(),
  createTherapist: vi.fn(),
  updateTherapist: vi.fn(),
  replaceAvailability: vi.fn(),
  findAppointmentById: vi.fn(),
  findAppointments: vi.fn(),
  createAppointment: vi.fn(),
  updateAppointment: vi.fn(),
  findUrgentQueue: vi.fn(),
  claimUrgent: vi.fn(),
  expireUrgentOlderThan: vi.fn(),
  countOverlapping: vi.fn(),
}));

vi.mock('./therapy.repository.js', () => ({
  therapyRepository: repository,
  appointmentInclude: {},
}));

/** A encomenda da consulta. O que interessa aqui e COM QUE VALOR e chamada. */
const createServiceOrder = vi.hoisted(() => vi.fn());
vi.mock('../revenue/revenue.service.js', () => ({ createServiceOrder }));

const {
  acceptUrgent,
  createAppointment,
  getAppointment,
  getClinicalNotes,
  listUrgentQueue,
  updateTherapist,
} = await import('./therapy.service.js');

const IGREJA = 'church-1';

const PSICOLOGO = {
  id: 'ther-1',
  churchId: IGREJA,
  userId: 'user-psi',
  status: 'ACTIVE',
  displayName: 'Dra. Ana',
  headline: null,
  bio: null,
  photoUrl: null,
  licenseRef: null,
  specialties: [],
  languages: ['pt'],
  acceptsUrgent: true,
  onDuty: true,
  sessionMinutes: 50,
  priceCents: 75000,
  availability: [],
};

/** Uma consulta com tudo o que ha de sensivel la dentro. */
function marcacao(overrides: Record<string, unknown> = {}) {
  return {
    id: 'apt-1',
    churchId: IGREJA,
    reference: 'TER-2026-ABC123',
    patientId: 'user-paciente',
    therapistId: 'ther-1',
    kind: 'SCHEDULED',
    status: 'CONFIRMED',
    reason: 'Ando com ataques de panico desde Marco.',
    clinicalNotes: 'Suspeita de perturbacao de ansiedade generalizada.',
    scheduledFor: new Date('2027-01-10T10:00:00Z'),
    durationMinutes: 50,
    videoRoom: 'ner-segredo',
    cancelReason: null,
    createdAt: new Date('2026-12-01T10:00:00Z'),
    acceptedAt: null,
    therapist: { id: 'ther-1', displayName: 'Dra. Ana', photoUrl: null },
    order: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('confidencialidade', () => {
  it('o administrador da igreja nao ve a consulta de outra pessoa', async () => {
    repository.findAppointmentById.mockResolvedValue(marcacao());
    // E administrador, mas nao e paciente nem psicologo atribuido.
    repository.findTherapistByUser.mockResolvedValue(null);

    await expect(
      getAppointment(IGREJA, 'apt-1', { userId: 'user-admin', role: 'CHURCH_ADMIN' }),
    ).rejects.toThrow(AppError);
  });

  it('responde 404 e nao 403, para nao confirmar que a consulta existe', async () => {
    repository.findAppointmentById.mockResolvedValue(marcacao());
    repository.findTherapistByUser.mockResolvedValue(null);

    const erro = await getAppointment(IGREJA, 'apt-1', {
      userId: 'user-admin',
      role: 'CHURCH_ADMIN',
    }).catch((e: AppError) => e);

    // Um 403 ("existe, mas nao e sua") ja dizia que aquela pessoa anda em
    // consultas -- que e precisamente o que nao se pode revelar.
    expect((erro as AppError).status).toBe(404);
  });

  it('as notas clinicas nunca saem no detalhe que o paciente recebe', async () => {
    repository.findAppointmentById.mockResolvedValue(marcacao());

    const dto = await getAppointment(IGREJA, 'apt-1', { userId: 'user-paciente' });

    expect(dto).not.toHaveProperty('clinicalNotes');
    expect(JSON.stringify(dto)).not.toContain('ansiedade generalizada');
  });

  it('o paciente nao consegue ler as notas nem pela rota propria', async () => {
    repository.findTherapistByUser.mockResolvedValue(null);

    await expect(getClinicalNotes(IGREJA, 'apt-1', { userId: 'user-paciente' })).rejects.toThrow(
      AppError,
    );
  });

  it('o psicologo que atende le as suas notas', async () => {
    repository.findTherapistByUser.mockResolvedValue(PSICOLOGO);
    repository.findAppointmentById.mockResolvedValue(marcacao());

    const notas = await getClinicalNotes(IGREJA, 'apt-1', { userId: 'user-psi' });

    expect(notas.clinicalNotes).toContain('ansiedade generalizada');
  });

  it('um psicologo nao le as notas de uma consulta que nao e sua', async () => {
    repository.findTherapistByUser.mockResolvedValue({ ...PSICOLOGO, id: 'ther-outro' });
    repository.findAppointmentById.mockResolvedValue(marcacao());

    await expect(getClinicalNotes(IGREJA, 'apt-1', { userId: 'user-psi' })).rejects.toThrow(
      AppError,
    );
  });
});

describe('fila de urgencias', () => {
  it('nao mostra o motivo a quem ainda nao assumiu o caso', async () => {
    repository.findTherapistByUser.mockResolvedValue(PSICOLOGO);
    repository.expireUrgentOlderThan.mockResolvedValue({ count: 0 });
    repository.findUrgentQueue.mockResolvedValue([
      {
        id: 'apt-urg',
        reference: 'TER-2026-URG001',
        createdAt: new Date(Date.now() - 15 * 60_000),
        reason: 'Pensamentos de me magoar.',
        patient: { name: 'Joana Mabote' },
      },
    ]);

    const fila = await listUrgentQueue(IGREJA, { userId: 'user-psi' });

    expect(fila).toHaveLength(1);
    expect(JSON.stringify(fila)).not.toContain('magoar');
    // Primeiro nome apenas: chega para tratar a pessoa por ela.
    expect(fila[0]?.patientFirstName).toBe('Joana');
    expect(JSON.stringify(fila)).not.toContain('Mabote');
  });

  it('mostra ha quanto tempo a pessoa espera', async () => {
    repository.findTherapistByUser.mockResolvedValue(PSICOLOGO);
    repository.expireUrgentOlderThan.mockResolvedValue({ count: 0 });
    repository.findUrgentQueue.mockResolvedValue([
      {
        id: 'apt-urg',
        reference: 'TER-2026-URG001',
        createdAt: new Date(Date.now() - 20 * 60_000),
        patient: { name: 'Joana' },
      },
    ]);

    const fila = await listUrgentQueue(IGREJA, { userId: 'user-psi' });
    expect(fila[0]?.waitingMinutes).toBeGreaterThanOrEqual(19);
    expect(fila[0]?.waitingMinutes).toBeLessThanOrEqual(21);
  });

  it('quem nao e psicologo aprovado nao ve a fila', async () => {
    repository.findTherapistByUser.mockResolvedValue(null);

    await expect(
      listUrgentQueue(IGREJA, { userId: 'user-admin', role: 'CHURCH_ADMIN' }),
    ).rejects.toThrow(AppError);
  });

  it('so um psicologo fica com a urgencia; o segundo recebe conflito', async () => {
    repository.findTherapistByUser.mockResolvedValue(PSICOLOGO);
    repository.findAppointmentById.mockResolvedValue(
      marcacao({ kind: 'URGENT', status: 'ACCEPTED' }),
    );

    // O primeiro UPDATE condicional afecta uma linha; o segundo, nenhuma.
    repository.claimUrgent.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    await expect(acceptUrgent(IGREJA, 'apt-urg', { userId: 'user-psi' })).resolves.toBeTruthy();

    const erro = await acceptUrgent(IGREJA, 'apt-urg', { userId: 'user-psi' }).catch(
      (e: AppError) => e,
    );
    expect((erro as AppError).status).toBe(409);
  });

  it('um psicologo que nao aceita urgencias nao pode assumir uma', async () => {
    repository.findTherapistByUser.mockResolvedValue({ ...PSICOLOGO, acceptsUrgent: false });

    await expect(acceptUrgent(IGREJA, 'apt-urg', { userId: 'user-psi' })).rejects.toThrow(AppError);
    expect(repository.claimUrgent).not.toHaveBeenCalled();
  });
});

describe('sala de video', () => {
  it('nao e revelada dias antes da consulta', async () => {
    repository.findAppointmentById.mockResolvedValue(marcacao());

    const dto = await getAppointment(IGREJA, 'apt-1', { userId: 'user-paciente' });

    // Marcada para 2027: um link que vive na resposta desde ja e um link que
    // anda a circular muito antes de ser preciso.
    expect(dto.videoRoom).toBeNull();
  });

  it('abre dez minutos antes da hora', async () => {
    const inicio = new Date(Date.now() + 5 * 60_000);
    repository.findAppointmentById.mockResolvedValue(marcacao({ scheduledFor: inicio }));

    const dto = await getAppointment(IGREJA, 'apt-1', { userId: 'user-paciente' });
    expect(dto.videoRoom).toBe('ner-segredo');
  });

  it('esta aberta enquanto a sessao decorre', async () => {
    repository.findAppointmentById.mockResolvedValue(marcacao({ status: 'IN_PROGRESS' }));

    const dto = await getAppointment(IGREJA, 'apt-1', { userId: 'user-paciente' });
    expect(dto.videoRoom).toBe('ner-segredo');
  });
});

describe('pedir atendimento', () => {
  it('exige conta -- nao ha atendimento anonimo', async () => {
    await expect(createAppointment(IGREJA, { kind: 'URGENT' }, {})).rejects.toThrow(AppError);
  });

  it('uma urgencia nasce sem psicologo, a espera de quem a assuma', async () => {
    repository.createAppointment.mockImplementation((args: { data: Record<string, unknown> }) =>
      Promise.resolve(
        marcacao({
          kind: 'URGENT',
          status: 'REQUESTED',
          therapistId: null,
          therapist: null,
          ...args,
        }),
      ),
    );

    await createAppointment(
      IGREJA,
      { kind: 'URGENT', reason: 'preciso de falar' },
      {
        userId: 'user-paciente',
      },
    );

    const dados = repository.createAppointment.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(dados['status']).toBe('REQUESTED');
    expect(dados['therapist']).toBeUndefined();
  });

  it('recusa marcar numa hora ja ocupada', async () => {
    repository.findTherapistById.mockResolvedValue(PSICOLOGO);
    repository.countOverlapping.mockResolvedValue(1);

    await expect(
      createAppointment(
        IGREJA,
        {
          kind: 'SCHEDULED',
          therapistId: 'ther-1',
          scheduledFor: new Date(Date.now() + 86_400_000).toISOString(),
        },
        { userId: 'user-paciente' },
      ),
    ).rejects.toThrow(AppError);
  });

  it('recusa marcar no passado', async () => {
    repository.findTherapistById.mockResolvedValue(PSICOLOGO);

    await expect(
      createAppointment(
        IGREJA,
        {
          kind: 'SCHEDULED',
          therapistId: 'ther-1',
          scheduledFor: new Date(Date.now() - 86_400_000).toISOString(),
        },
        { userId: 'user-paciente' },
      ),
    ).rejects.toThrow(AppError);
  });
});

describe('perfil do psicologo', () => {
  it('um voluntario nao se aprova a si mesmo', async () => {
    repository.findTherapistById.mockResolvedValue({ ...PSICOLOGO, status: 'PENDING' });

    await expect(
      updateTherapist(IGREJA, 'ther-1', { status: 'ACTIVE' }, { userId: 'user-psi' }, false),
    ).rejects.toThrow(AppError);
  });

  it('o proprio muda a sua biografia', async () => {
    repository.findTherapistById.mockResolvedValue(PSICOLOGO);
    repository.updateTherapist.mockResolvedValue({ ...PSICOLOGO, bio: 'nova' });

    const perfil = await updateTherapist(
      IGREJA,
      'ther-1',
      { bio: 'nova' },
      { userId: 'user-psi' },
      false,
    );

    expect(perfil.bio).toBe('nova');
  });

  it('nao se mexe no perfil de outra pessoa', async () => {
    repository.findTherapistById.mockResolvedValue(PSICOLOGO);

    await expect(
      updateTherapist(IGREJA, 'ther-1', { bio: 'x' }, { userId: 'outro' }, false),
    ).rejects.toThrow(AppError);
  });
});

describe('preco da consulta', () => {
  beforeEach(() => {
    repository.findTherapistById.mockResolvedValue(PSICOLOGO);
    repository.countOverlapping.mockResolvedValue(0);
    repository.createAppointment.mockResolvedValue(marcacao());
  });

  const amanha = () => new Date(Date.now() + 86_400_000).toISOString();

  it('cobra o preco do PERFIL, nao o que vier do formulario', async () => {
    createServiceOrder.mockResolvedValue({ id: 'ord-1' });

    await createAppointment(
      IGREJA,
      {
        kind: 'SCHEDULED',
        therapistId: 'ther-1',
        scheduledFor: amanha(),
        // Um cliente malicioso a tentar pagar 1 MT por uma consulta de 750.
        priceCents: 100,
        amountCents: 100,
      } as never,
      { userId: 'user-paciente' },
    );

    const pedido = createServiceOrder.mock.calls[0]?.[1] as { amountCents: number };
    expect(pedido.amountCents).toBe(75000);
  });

  it('um voluntario que nao cobra nao gera encomenda nenhuma', async () => {
    repository.findTherapistById.mockResolvedValue({ ...PSICOLOGO, priceCents: 0 });
    createServiceOrder.mockResolvedValue(null);

    await createAppointment(
      IGREJA,
      { kind: 'SCHEDULED', therapistId: 'ther-1', scheduledFor: amanha() },
      { userId: 'user-paciente' },
    );

    const dados = repository.createAppointment.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(dados['order']).toBeUndefined();
  });

  it('uma urgencia nao cobra nada -- quem esta em crise nao passa por caixa', async () => {
    repository.createAppointment.mockResolvedValue(marcacao({ kind: 'URGENT' }));

    await createAppointment(IGREJA, { kind: 'URGENT' }, { userId: 'user-paciente' });

    expect(createServiceOrder).not.toHaveBeenCalled();
  });

  it('deixa de mandar pagar depois de a encomenda estar confirmada', async () => {
    repository.findAppointmentById.mockResolvedValue(
      marcacao({ order: { id: 'ord-1', status: 'CONFIRMED', totalCents: 75000 } }),
    );

    const dto = await getAppointment(IGREJA, 'apt-1', { userId: 'user-paciente' });

    expect(dto.priceCents).toBe(75000);
    expect(dto.orderId).toBeNull();
  });

  it('manda pagar enquanto a encomenda estiver pendente', async () => {
    repository.findAppointmentById.mockResolvedValue(
      marcacao({ order: { id: 'ord-1', status: 'PENDING', totalCents: 75000 } }),
    );

    const dto = await getAppointment(IGREJA, 'apt-1', { userId: 'user-paciente' });
    expect(dto.orderId).toBe('ord-1');
  });
});
