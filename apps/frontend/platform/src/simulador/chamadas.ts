/**
 * Chamadas de voz para pessoas com deficiencia visual.
 *
 * O telemovel toca (a hora marcada, pelo "Ligar agora" do painel, ou com um
 * duplo clique no ecra durante o pitch); quem atende ouve a mensagem e
 * responde com as teclas: 1 confirma, 2 repete. Nas contribuicoes, o 1 pede o
 * PIN e o pagamento faz-se ali mesmo, sem menu USSD nenhum. As mensagens
 * (bom dia, uma palavra) so se ouvem.
 *
 * Os textos estao em falas.ts; o audio gerado por IA em
 * public/simulador/voz/<chave>.mp3. Sem o ficheiro, o telemovel usa a voz do
 * aparelho -- e mostra sempre o texto no ecra.
 */
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { confirmOrder, createOrder } from './api';
import { carteiraDoPin } from './carteiras';
import {
  CHAMADAS,
  FALAS_GERAIS,
  falaPagamento,
  NOME_REDE,
  type Chamada,
  type FalaGeral,
  type Periodo,
} from './falas';
import {
  confirmar,
  enviarSms,
  ligacaoPendente,
  marcarProgramada,
  marcarVisto,
  type Ligacao,
} from './store';
import { mt } from './ussd';

export { CHAMADAS };

const VOZ_DIR = path.join(process.cwd(), 'public/simulador/voz');

function mp3(chave: string) {
  return existsSync(path.join(VOZ_DIR, `${chave}.mp3`)) ? `/simulador/voz/${chave}.mp3` : null;
}

function paraTelemovel(chamada: Chamada) {
  return {
    id: chamada.id,
    titulo: chamada.titulo,
    mensagem: chamada.mensagem,
    audio: mp3(chamada.id),
    // Mensagem simples: desliga sozinha depois de ouvida.
    soOuvir: chamada.tipo === 'mensagem',
  };
}

function agoraMaputo() {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Maputo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '00';
  const hora = Number(get('hour'));
  const periodo: Periodo = hora >= 5 && hora < 12 ? 'manha' : hora >= 12 && hora < 18 ? 'tarde' : 'noite';
  return {
    dia: `${get('year')}-${get('month')}-${get('day')}`,
    minutos: hora * 60 + Number(get('minute')),
    periodo,
  };
}

/**
 * Proxima chamada para este telemovel: primeiro as lancadas do painel, depois
 * as programadas (tocam uma vez por dia, nos 15 minutos depois da hora).
 */
export function proximaChamada(phone: string) {
  marcarVisto(phone);

  const manual: Ligacao | undefined = ligacaoPendente(phone);
  const lancada = manual && CHAMADAS.find((c) => c.id === manual.chamadaId);
  if (lancada) return paraTelemovel(lancada);

  const { dia, minutos } = agoraMaputo();
  for (const chamada of CHAMADAS) {
    if (!chamada.hora) continue;
    const [h, m] = chamada.hora.split(':').map(Number);
    const inicio = h! * 60 + m!;
    if (minutos >= inicio && minutos < inicio + 15 && marcarProgramada(`${chamada.id}|${dia}|${phone}`)) {
      return paraTelemovel(chamada);
    }
  }
  return null;
}

/**
 * Duplo clique no ecra: uma chamada qualquer, diferente da ultima. "Bom dia"
 * so de manha, "boa noite" so a noite.
 */
export function chamadaAleatoria(anterior?: string) {
  const { periodo } = agoraMaputo();
  const opcoes = CHAMADAS.filter(
    (c) => c.id !== anterior && (!c.periodo || c.periodo === periodo),
  );
  return paraTelemovel(opcoes[Math.floor(Math.random() * opcoes.length)]!);
}

interface Resposta {
  fala: string;
  audio: string | null;
  fim: boolean;
  /** true = as proximas 4 teclas sao o PIN. */
  pin?: boolean;
}

function geral(chave: FalaGeral, extra: Partial<Resposta> = {}): Resposta {
  return { fala: FALAS_GERAIS[chave], audio: mp3(chave), fim: false, ...extra };
}

async function pagarPorVoz(phone: string, chamada: Chamada, pin: string): Promise<Resposta> {
  const carteira = carteiraDoPin(pin);
  if (!carteira) return geral('pin-incorrecto', { pin: true });

  const { proposito, valorCents } = chamada.pagamento!;
  try {
    const order = await createOrder({
      lines: [{ donation: { purpose: proposito, amountCents: valorCents } }],
      method: carteira,
      buyerPhone: `+258${phone}`,
      note: `Chamada de voz: ${chamada.titulo}`,
    });
    const ref = `${carteira}-SIM-${randomBytes(4).toString('hex').toUpperCase()}`;
    await confirmOrder(order.id, ref);
    enviarSms(
      phone,
      `Recebemos ${mt(valorCents)} (${chamada.titulo}) por ${NOME_REDE[carteira]}. Ref: ${order.reference}. Obrigado.`,
    );
    return {
      fala: falaPagamento(chamada, carteira),
      audio: mp3(`${chamada.id}-pago-${carteira.toLowerCase()}`),
      fim: true,
    };
  } catch {
    return geral('pagamento-falhou', { fim: true });
  }
}

/**
 * Tecla premida durante a chamada. Devolve o que a voz diz a seguir. O PIN
 * chega como "PIN:1234" depois de a voz o pedir.
 */
export async function responder(phone: string, chamadaId: string, tecla: string): Promise<Resposta> {
  const chamada = CHAMADAS.find((c) => c.id === chamadaId);
  if (!chamada) return { fala: '', audio: null, fim: true };

  if (tecla === '2') return { fala: chamada.mensagem, audio: mp3(chamada.id), fim: false };

  if (tecla.startsWith('PIN:') && chamada.tipo === 'contribuicao') {
    return pagarPorVoz(phone, chamada, tecla.slice(4));
  }

  if (tecla === '1' && chamada.tipo === 'contribuicao') return geral('pedir-pin', { pin: true });

  if (tecla === '1' && chamada.tipo === 'presenca') {
    if (confirmar({ chamadaId, titulo: chamada.titulo, telefone: phone })) enviarSms(phone, chamada.sms!);
    return { fala: chamada.confirmacao!, audio: mp3(`${chamada.id}-confirmacao`), fim: true };
  }

  return geral('opcao-invalida');
}
