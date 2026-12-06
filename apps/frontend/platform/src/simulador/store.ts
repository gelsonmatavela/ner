/**
 * Estado proprio do simulador: SMS recebidos e a lista de trabalhos.
 *
 * Nada disto e dinheiro -- o dinheiro vive na API. Fica num ficheiro JSON em
 * .simulador/, fora do git, para sobreviver a um reinicio do servidor.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Rede } from './api';

export interface Sms {
  id: number;
  to: string;
  from: string;
  body: string;
  at: string;
  read: boolean;
}

export type EstadoTrabalho = 'ABERTO' | 'ACEITE' | 'PAGO';

export interface Trabalho {
  codigo: string;
  tipo: string;
  precoCents: number;
  cliente: string;
  clienteRede: Rede;
  irmao: string | null;
  estado: EstadoTrabalho;
  pedidoEm: string;
  aceiteEm: string | null;
  pagoEm: string | null;
  referencia: string | null;
}

/** Uma chamada de voz posta a tocar num telemovel. */
export interface Ligacao {
  id: number;
  chamadaId: string;
  /** null = todos os telemoveis abertos */
  para: string | null;
  em: string;
  entregue: string[];
}

export interface Confirmacao {
  chamadaId: string;
  titulo: string;
  telefone: string;
  em: string;
}

interface Estado {
  seq: number;
  sms: Sms[];
  trabalhos: Trabalho[];
  /** telefone do irmao -> beneficiario na API */
  irmaos: Record<string, string>;
  ligacoes: Ligacao[];
  /** "chamadaId|AAAA-MM-DD|telefone" das chamadas programadas ja feitas */
  programadasFeitas: string[];
  confirmacoes: Confirmacao[];
  /** telefone -> ultima vez que o telemovel falou com o servidor */
  vistos: Record<string, string>;
}

const DIR = path.join(process.cwd(), '.simulador');
const FILE = path.join(DIR, 'estado.json');

const globalStore = globalThis as unknown as { __simuladorEstado?: Estado };

function load(): Estado {
  if (globalStore.__simuladorEstado) return globalStore.__simuladorEstado;
  let estado: Estado = {
    seq: 0,
    sms: [],
    trabalhos: [],
    irmaos: {},
    ligacoes: [],
    programadasFeitas: [],
    confirmacoes: [],
    vistos: {},
  };
  if (existsSync(FILE)) {
    try {
      estado = { ...estado, ...(JSON.parse(readFileSync(FILE, 'utf8')) as Partial<Estado>) };
    } catch {
      // ficheiro estragado: recomeca vazio
    }
  }
  globalStore.__simuladorEstado = estado;
  return estado;
}

function save() {
  if (!existsSync(DIR)) {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(path.join(DIR, '.gitignore'), '*\n');
  }
  writeFileSync(FILE, JSON.stringify(load(), null, 2));
}

export const SMS_REMETENTE = 'IGREJA SUST.';

export function enviarSms(to: string, body: string) {
  const estado = load();
  estado.seq += 1;
  estado.sms.push({ id: estado.seq, to, from: SMS_REMETENTE, body, at: new Date().toISOString(), read: false });
  save();
}

export function smsDe(phone: string): Sms[] {
  return load()
    .sms.filter((sms) => sms.to === phone)
    .sort((a, b) => b.id - a.id);
}

export function marcarLida(phone: string, id: number) {
  const sms = load().sms.find((item) => item.to === phone && item.id === id);
  if (sms && !sms.read) {
    sms.read = true;
    save();
  }
}

export function todosSms(limit = 40): Sms[] {
  return [...load().sms].sort((a, b) => b.id - a.id).slice(0, limit);
}

export function trabalhos(): Trabalho[] {
  return load().trabalhos;
}

export function novoTrabalho(input: Pick<Trabalho, 'tipo' | 'precoCents' | 'cliente' | 'clienteRede'>): Trabalho {
  const estado = load();
  const trabalho: Trabalho = {
    ...input,
    codigo: `T-${estado.trabalhos.length + 1}`,
    irmao: null,
    estado: 'ABERTO',
    pedidoEm: new Date().toISOString(),
    aceiteEm: null,
    pagoEm: null,
    referencia: null,
  };
  estado.trabalhos.push(trabalho);
  save();
  return trabalho;
}

export function actualizarTrabalho(codigo: string, patch: Partial<Trabalho>) {
  const trabalho = load().trabalhos.find((item) => item.codigo === codigo);
  if (trabalho) {
    Object.assign(trabalho, patch);
    save();
  }
  return trabalho;
}

export function beneficiarioDoIrmao(phone: string): string | undefined {
  return load().irmaos[phone];
}

export function guardarIrmao(phone: string, beneficiaryId: string) {
  load().irmaos[phone] = beneficiaryId;
  save();
}

// ------------------------------------------------------------ chamadas de voz

export function marcarVisto(phone: string) {
  load().vistos[phone] = new Date().toISOString();
}

/** Telemoveis abertos no ultimo minuto. */
export function telemoveisOnline(): string[] {
  const limite = Date.now() - 60_000;
  return Object.entries(load().vistos)
    .filter(([, em]) => Date.parse(em) > limite)
    .map(([phone]) => phone);
}

export function novaLigacao(chamadaId: string, para: string | null): Ligacao {
  const estado = load();
  estado.seq += 1;
  const ligacao: Ligacao = { id: estado.seq, chamadaId, para, em: new Date().toISOString(), entregue: [] };
  estado.ligacoes.push(ligacao);
  save();
  return ligacao;
}

/** Ligacao manual por entregar a este telemovel (validas 2 minutos). */
export function ligacaoPendente(phone: string): Ligacao | undefined {
  const limite = Date.now() - 2 * 60_000;
  const ligacao = load().ligacoes.find(
    (item) =>
      Date.parse(item.em) > limite &&
      (item.para === null || item.para === phone) &&
      !item.entregue.includes(phone),
  );
  if (ligacao) {
    ligacao.entregue.push(phone);
    save();
  }
  return ligacao;
}

/** true na primeira vez que a chamada programada toca neste telemovel hoje. */
export function marcarProgramada(chave: string) {
  const estado = load();
  if (estado.programadasFeitas.includes(chave)) return false;
  estado.programadasFeitas.push(chave);
  save();
  return true;
}

export function confirmar(confirmacao: Omit<Confirmacao, 'em'>) {
  const estado = load();
  const ja = estado.confirmacoes.some(
    (item) => item.chamadaId === confirmacao.chamadaId && item.telefone === confirmacao.telefone,
  );
  if (!ja) {
    estado.confirmacoes.push({ ...confirmacao, em: new Date().toISOString() });
    save();
  }
  return !ja;
}

export function confirmacoes(): Confirmacao[] {
  return [...load().confirmacoes].reverse();
}
