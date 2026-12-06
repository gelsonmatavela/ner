/**
 * Motor do menu USSD *0001#.
 *
 * Cada pedido traz o que o utilizador escreveu e devolve o ecra seguinte. O
 * PIN diz por que carteira sai o dinheiro (M-Pesa, e-Mola, mKesh). Antes do
 * PIN, a pessoa pode identificar-se com o nome -- e opcional, e serve para a
 * igreja saber quem pagou (por exemplo, a entrada num encontro).
 */
import { randomBytes } from 'node:crypto';
import {
  confirmOrder,
  createBeneficiary,
  createCatalogItem,
  createOrder,
  listCatalog,
  type CatalogItem,
  type OrderLine,
  type Rede,
  type Source,
} from './api';
import { carteiraDoPin } from './carteiras';
import { NOME_REDE } from './falas';
import { beneficiarioIgreja, garantirDados, PCT_IRMAO, TIPOS_TRABALHO } from './seed';
import {
  actualizarTrabalho,
  beneficiarioDoIrmao,
  enviarSms,
  guardarIrmao,
  novoTrabalho,
  trabalhos,
  type Trabalho,
} from './store';

export const CODIGO = '*0001#';

export { NOME_REDE };

export interface Ecra {
  text: string;
  /** true = a sessao terminou, o telemovel so mostra a mensagem. */
  end: boolean;
  /** true = o que se escreve e um PIN e aparece com asteriscos. */
  pin?: boolean;
  /** true = pede texto: o teclado escreve letras (multitoque). */
  texto?: boolean;
}

/** O que se paga quando o PIN e aceite. */
type Pagamento =
  | { kind: 'linha'; titulo: string; lines: OrderLine[]; totalCents: number }
  | { kind: 'trabalho'; codigo: string };

interface Sessao {
  phone: string;
  rede: Rede;
  state: string;
  itens: CatalogItem[];
  lista: Trabalho[];
  escolha: number;
  pagamento?: Pagamento;
  cabecalho?: string;
  ecraPin?: string;
  /** Nome que a pessoa escreveu, se quis identificar-se. */
  nome?: string;
  visto: number;
}

const globalSessions = globalThis as unknown as { __ussdSessoes?: Map<string, Sessao> };
const sessoes = (globalSessions.__ussdSessoes ??= new Map<string, Sessao>());

const MENU = 'IGREJA SUST.\n1 Dízimo\n2 Oferta\n3 Artigos\n4 Música\n5 Encontros\n6 Trabalhos';
const TRAB_MENU = 'Trabalhos\n1 Pedir serviço\n2 Lista de trabalhos\n3 Os meus pedidos\n0 Voltar';

const LISTAS: Record<string, { titulo: string; source: Source }> = {
  '3': { titulo: 'Artigos', source: 'PRODUCT' },
  '4': { titulo: 'Música', source: 'DIGITAL' },
  '5': { titulo: 'Encontros', source: 'EVENT_TICKET' },
};

export function mt(cents: number): string {
  const [inteiro, dec] = (cents / 100).toFixed(2).split('.');
  return `${inteiro!.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec} MT`;
}

function e164(phone: string) {
  return phone.startsWith('+') ? phone : `+258${phone}`;
}

const ecra = (text: string, end = false, pin = false): Ecra => ({ text, end, pin });
const fim = (text: string) => ecra(text, true);

const IDENTIFICAR = 'Quer identificar-se?\n(opcional)\n1 Sim, com o nome\n2 Não, anónimo';

/** Antes do PIN: a pessoa escolhe se diz o nome. */
function pedirPin(s: Sessao, pagamento: Pagamento, cabecalho: string): Ecra {
  s.pagamento = pagamento;
  s.cabecalho = cabecalho;
  s.nome = undefined;
  s.state = 'IDENT';
  return ecra(`${cabecalho}\n\n${IDENTIFICAR}`);
}

function ecraDoPin(s: Sessao): Ecra {
  const quem = s.nome ? `\nNome: ${s.nome}` : '';
  s.ecraPin = `${s.cabecalho}${quem}\n\nConfirme com\no seu PIN`;
  s.state = 'PIN';
  return ecra(s.ecraPin, false, true);
}

function partIrmao(cents: number) {
  return Math.round((cents * PCT_IRMAO) / 100);
}

// ------------------------------------------------------------------ pagamento

/** Cria a encomenda na API e confirma-a como se o operador tivesse pago. */
async function pagar(s: Sessao, carteira: Rede, lines: OrderLine[], note: string) {
  const order = await createOrder({
    lines,
    method: carteira,
    buyerPhone: e164(s.phone),
    ...(s.nome ? { buyerName: s.nome } : {}),
    note,
  });
  const providerRef = `${carteira}-SIM-${randomBytes(4).toString('hex').toUpperCase()}`;
  return confirmOrder(order.id, providerRef);
}

async function executarPagamento(s: Sessao, carteira: Rede): Promise<Ecra> {
  const p = s.pagamento!;
  const rede = NOME_REDE[carteira];

  if (p.kind === 'linha') {
    const order = await pagar(s, carteira, p.lines, `Simulador USSD ${CODIGO}`);
    enviarSms(
      s.phone,
      `Recebemos ${mt(order.totalCents)} (${p.titulo}) por ${rede}. Ref: ${order.reference}. Obrigado.`,
    );
    return fim(`Pagamento feito.\n${mt(order.totalCents)} foi para\na conta da igreja.\nRef: ${order.reference}`);
  }

  const trabalho = trabalhos().find((t) => t.codigo === p.codigo);
  if (!trabalho || trabalho.estado !== 'ACEITE' || !trabalho.irmao) {
    return fim('Este trabalho já não\npode ser pago.');
  }

  // Cada trabalho e um item de servico com a sua divisao: a maior parte para
  // o irmao que o fez, o resto para a igreja.
  const igreja = await beneficiarioIgreja();
  let irmaoId = beneficiarioDoIrmao(trabalho.irmao);
  if (!irmaoId) {
    const criado = await createBeneficiary({
      kind: 'PARTNER',
      name: `Irmão ${trabalho.irmao}`,
      payoutPhone: e164(trabalho.irmao),
    });
    irmaoId = criado.id;
    guardarIrmao(trabalho.irmao, irmaoId);
  }
  const item = await createCatalogItem({
    source: 'SERVICE',
    slug: `trabalho-${trabalho.codigo.toLowerCase()}-${randomBytes(3).toString('hex')}`,
    name: `${trabalho.tipo} (${trabalho.codigo})`,
    priceCents: trabalho.precoCents,
    splits: [
      { beneficiaryId: irmaoId, basisPoints: PCT_IRMAO * 100 },
      { beneficiaryId: igreja.id, basisPoints: 10_000 - PCT_IRMAO * 100 },
    ],
  });

  const order = await pagar(s, carteira, [{ catalogItemId: item.id }], `Trabalho ${trabalho.codigo}`);
  actualizarTrabalho(trabalho.codigo, {
    estado: 'PAGO',
    pagoEm: new Date().toISOString(),
    referencia: order.reference,
  });

  const parte = order.items[0]?.splits.find((split) => split.basisPoints === PCT_IRMAO * 100);
  enviarSms(
    s.phone,
    `Pagou ${mt(order.totalCents)} pelo trabalho ${trabalho.codigo} (${trabalho.tipo}) por ${rede}. Ref: ${order.reference}. Obrigado.`,
  );
  enviarSms(
    trabalho.irmao,
    `O cliente pagou o trabalho ${trabalho.codigo}. Vai receber ${mt(parte?.amountCents ?? partIrmao(trabalho.precoCents))}. Ref: ${order.reference}. Já pode aceitar outro trabalho.`,
  );
  return fim(`Pagamento feito.\n${mt(order.totalCents)} foi para\na conta da igreja.\nRef: ${order.reference}`);
}

// ------------------------------------------------------------------- listas

async function abrirLista(s: Sessao, op: string): Promise<Ecra> {
  const lista = LISTAS[op]!;
  s.itens = (await listCatalog(lista.source))
    .filter(
      (item) =>
        item.active &&
        item.priceCents > 0 &&
        (item.stock === null || item.stock > 0) &&
        !item.slug.startsWith('trabalho-'),
    )
    .slice(0, 8);
  if (s.itens.length === 0) return fim(`${lista.titulo}\nNada disponível\nde momento.`);
  s.state = `LISTA:${op}`;
  const linhas = s.itens.map((item, i) => `${i + 1} ${item.name} ${mt(item.priceCents)}`);
  return ecra(`${lista.titulo}\n${linhas.join('\n')}\n0 Voltar`);
}

// ---------------------------------------------------------- demonstracao
// No pitch a lista nunca pode estar vazia: se faltar, entram pedidos de
// clientes de exemplo, e quem abre "Os meus pedidos" sem nada para pagar
// recebe um pedido ja aceite por um irmao de exemplo.

function numeroExemplo() {
  const prefixos = ['84', '85', '86', '87', '82', '83'];
  const prefixo = prefixos[Math.floor(Math.random() * prefixos.length)]!;
  return prefixo + String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
}

function tipoAoAcaso() {
  return TIPOS_TRABALHO[Math.floor(Math.random() * TIPOS_TRABALHO.length)]!;
}

function garantirListaDeTrabalhos(s: Sessao) {
  for (let i = trabalhosAbertos(s).length; i < 3; i += 1) {
    const tipo = tipoAoAcaso();
    novoTrabalho({ tipo: tipo.nome, precoCents: tipo.precoCents, cliente: numeroExemplo(), clienteRede: 'MPESA' });
  }
}

function garantirPedidoParaPagar(s: Sessao) {
  if (meusPedidos(s).some((t) => t.estado === 'ACEITE')) return;
  const tipo = tipoAoAcaso();
  const t = novoTrabalho({ tipo: tipo.nome, precoCents: tipo.precoCents, cliente: s.phone, clienteRede: s.rede });
  actualizarTrabalho(t.codigo, { estado: 'ACEITE', irmao: numeroExemplo(), aceiteEm: new Date().toISOString() });
}

function trabalhosAbertos(s: Sessao) {
  return trabalhos().filter((t) => t.estado === 'ABERTO' && t.cliente !== s.phone);
}

function meusPedidos(s: Sessao) {
  return trabalhos().filter((t) => t.cliente === s.phone && t.estado !== 'PAGO');
}

function trabalhoActivo(phone: string) {
  return trabalhos().find((t) => t.irmao === phone && t.estado === 'ACEITE');
}

// -------------------------------------------------------------------- motor

async function passo(s: Sessao, input: string): Promise<Ecra> {
  const [state, arg] = s.state.split(':');

  switch (state) {
    case 'MENU': {
      if (input === '1' || input === '2') {
        s.state = `VALOR:${input}`;
        return ecra(`${input === '1' ? 'Dízimo' : 'Oferta'}\nValor (MT):`);
      }
      if (LISTAS[input]) return abrirLista(s, input);
      if (input === '6') {
        s.state = 'TRAB';
        return ecra(TRAB_MENU);
      }
      return ecra(`Opção inválida.\n${MENU}`);
    }

    case 'VALOR': {
      const titulo = arg === '1' ? 'Dízimo' : 'Oferta';
      const valor = Number(input);
      if (!/^\d+$/.test(input) || valor <= 0 || valor > 1_000_000) {
        return ecra(`${titulo}\nValor inválido.\nValor (MT):`);
      }
      const amountCents = valor * 100;
      return pedirPin(
        s,
        {
          kind: 'linha',
          titulo,
          totalCents: amountCents,
          lines: [{ donation: { purpose: arg === '1' ? 'TITHE' : 'OFFERING', amountCents } }],
        },
        `${titulo}\nValor (MT): ${valor}`,
      );
    }

    case 'LISTA': {
      if (input === '0') {
        s.state = 'MENU';
        return ecra(MENU);
      }
      const item = s.itens[Number(input) - 1];
      if (!item) return abrirLista(s, arg!);
      return pedirPin(
        s,
        { kind: 'linha', titulo: item.name, totalCents: item.priceCents, lines: [{ catalogItemId: item.id }] },
        `${item.name}\nPreço: ${mt(item.priceCents)}`,
      );
    }

    case 'IDENT': {
      if (input === '1') {
        s.state = 'NOME';
        return { text: 'O seu nome:\n(use as letras\ndo teclado)', end: false, texto: true };
      }
      if (input === '2') return ecraDoPin(s);
      return ecra(`Opção inválida.\n${IDENTIFICAR}`);
    }

    case 'NOME': {
      const nome = input.replace(/\s+/g, ' ').trim();
      if (nome.length < 2 || nome.length > 60 || !/\p{L}/u.test(nome)) {
        return { text: 'Nome inválido.\nO seu nome:', end: false, texto: true };
      }
      s.nome = nome;
      return ecraDoPin(s);
    }

    case 'PIN': {
      // O PIN de teste diz a carteira (ver carteiras.ts).
      const carteira = carteiraDoPin(input);
      if (!carteira) return ecra(`PIN incorrecto.\n${s.ecraPin}`, false, true);
      try {
        return await executarPagamento(s, carteira);
      } catch (error) {
        return fim(`Pagamento falhou.\n${error instanceof Error ? error.message : ''}`);
      }
    }

    // --------------------------------------------------------- trabalhos
    case 'TRAB': {
      if (input === '0') {
        s.state = 'MENU';
        return ecra(MENU);
      }
      if (input === '1') {
        s.state = 'T_TIPO';
        const linhas = TIPOS_TRABALHO.map((t, i) => `${i + 1} ${t.nome} ${mt(t.precoCents)}`);
        return ecra(`Que serviço?\n${linhas.join('\n')}\n0 Voltar`);
      }
      if (input === '2') {
        const activo = trabalhoActivo(s.phone);
        if (activo) {
          return fim(`Já tem o trabalho\n${activo.codigo} (${activo.tipo}).\nSó um de cada vez:\nfica livre quando\no cliente pagar.`);
        }
        garantirListaDeTrabalhos(s);
        s.lista = trabalhosAbertos(s).slice(0, 8);
        s.state = 'T_LISTA';
        const linhas = s.lista.map((t, i) => `${i + 1} ${t.codigo} ${t.tipo} ${mt(t.precoCents)}`);
        return ecra(`Trabalhos abertos\n${linhas.join('\n')}\n0 Voltar`);
      }
      if (input === '3') {
        garantirPedidoParaPagar(s);
        s.lista = meusPedidos(s).slice(0, 8);
        s.state = 'T_MEUS';
        const linhas = s.lista.map(
          (t, i) => `${i + 1} ${t.codigo} ${t.tipo} (${t.estado === 'ABERTO' ? 'à espera' : 'aceite'})`,
        );
        return ecra(`Os meus pedidos\n${linhas.join('\n')}\n0 Voltar`);
      }
      return ecra(`Opção inválida.\n${TRAB_MENU}`);
    }

    case 'T_TIPO': {
      if (input === '0') {
        s.state = 'TRAB';
        return ecra(TRAB_MENU);
      }
      const tipo = TIPOS_TRABALHO[Number(input) - 1];
      if (!tipo) { s.state = 'TRAB'; return passo(s, '1'); }
      s.escolha = Number(input) - 1;
      s.state = 'T_PEDIR';
      return ecra(`${tipo.nome}\nPreço fixo: ${mt(tipo.precoCents)}\nPaga no fim, quando\no trabalho estiver feito.\n1 Confirmar pedido\n0 Voltar`);
    }

    case 'T_PEDIR': {
      const tipo = TIPOS_TRABALHO[s.escolha]!;
      if (input !== '1') {
        s.state = 'TRAB';
        return ecra(TRAB_MENU);
      }
      const t = novoTrabalho({ tipo: tipo.nome, precoCents: tipo.precoCents, cliente: s.phone, clienteRede: s.rede });
      enviarSms(
        s.phone,
        `Pedido ${t.codigo} (${t.tipo}, ${mt(t.precoCents)}) registado. Vai receber SMS quando um irmão aceitar.`,
      );
      return fim(`Pedido ${t.codigo} registado.\nEntrou na lista de\ntrabalhos. Vai receber\nSMS quando um irmão\naceitar.`);
    }

    case 'T_LISTA': {
      if (input === '0') {
        s.state = 'TRAB';
        return ecra(TRAB_MENU);
      }
      const t = s.lista[Number(input) - 1];
      if (!t) { s.state = 'TRAB'; return passo(s, '2'); }
      s.escolha = Number(input) - 1;
      s.state = 'T_ACEITAR';
      return ecra(`${t.codigo} ${t.tipo}\nPreço: ${mt(t.precoCents)}\nVai receber: ${mt(partIrmao(t.precoCents))}\n1 Aceitar\n0 Voltar`);
    }

    case 'T_ACEITAR': {
      const escolhido = s.lista[s.escolha]!;
      if (input !== '1') {
        s.state = 'TRAB';
        return ecra(TRAB_MENU);
      }
      // Verifica outra vez: entre a lista e o "1", outro irmao pode ter aceite.
      const activo = trabalhoActivo(s.phone);
      if (activo) return fim(`Já tem o trabalho\n${activo.codigo}. Só um\nde cada vez.`);
      const actual = trabalhos().find((t) => t.codigo === escolhido.codigo);
      if (!actual || actual.estado !== 'ABERTO') {
        return fim(`${escolhido.codigo} já foi aceite\npor outro irmão.`);
      }
      actualizarTrabalho(actual.codigo, { estado: 'ACEITE', irmao: s.phone, aceiteEm: new Date().toISOString() });
      enviarSms(
        s.phone,
        `Confirmado: aceitou o trabalho ${actual.codigo} (${actual.tipo}). Cliente: ${actual.cliente}. Vai receber ${mt(partIrmao(actual.precoCents))} quando o cliente pagar.`,
      );
      enviarSms(
        actual.cliente,
        `O seu pedido ${actual.codigo} (${actual.tipo}) foi aceite pelo irmão ${s.phone}. Quando o trabalho estiver feito, confirme e pague em Trabalhos, Os meus pedidos.`,
      );
      return fim(`Aceitou ${actual.codigo}.\nVai receber SMS\nde confirmação.`);
    }

    case 'T_MEUS': {
      if (input === '0') {
        s.state = 'TRAB';
        return ecra(TRAB_MENU);
      }
      const t = s.lista[Number(input) - 1];
      if (!t) { s.state = 'TRAB'; return passo(s, '3'); }
      if (t.estado === 'ABERTO') return fim(`${t.codigo} ainda está\nà espera de um\nirmão. Vai receber\nSMS.`);
      s.escolha = Number(input) - 1;
      s.state = 'T_CONFIRMAR';
      return ecra(`${t.codigo} ${t.tipo}\nIrmão: ${t.irmao}\nValor: ${mt(t.precoCents)}\n1 Confirmar e pagar\n0 Voltar`);
    }

    case 'T_CONFIRMAR': {
      const t = s.lista[s.escolha]!;
      if (input !== '1') {
        s.state = 'TRAB';
        return ecra(TRAB_MENU);
      }
      return pedirPin(s, { kind: 'trabalho', codigo: t.codigo }, `${t.codigo} ${t.tipo}\nValor (MT): ${t.precoCents / 100}`);
    }
  }

  return fim('Sessão terminada.');
}

export async function ussd(input: {
  sessionId: string;
  phone: string;
  rede: Rede;
  text: string;
}): Promise<Ecra> {
  const agora = Date.now();
  for (const [id, sessao] of sessoes) if (agora - sessao.visto > 5 * 60_000) sessoes.delete(id);

  const text = input.text.trim();
  let s = sessoes.get(input.sessionId);

  if (!s) {
    if (text !== CODIGO) return fim('Código USSD\ndesconhecido.');
    try {
      await garantirDados();
    } catch (error) {
      return fim(`Serviço indisponível.\n${error instanceof Error ? error.message : ''}`);
    }
    s = { phone: input.phone, rede: input.rede, state: 'MENU', itens: [], lista: [], escolha: 0, visto: agora };
    sessoes.set(input.sessionId, s);
    return ecra(MENU);
  }

  s.visto = agora;
  let resposta: Ecra;
  try {
    resposta = await passo(s, text);
  } catch (error) {
    resposta = fim(`Erro: ${error instanceof Error ? error.message : 'tente de novo.'}`);
  }
  if (resposta.end) sessoes.delete(input.sessionId);
  return resposta;
}
