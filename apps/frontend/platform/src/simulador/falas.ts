/**
 * Tudo o que a voz das chamadas diz.
 *
 * Cada frase tem uma chave; o audio gerado por IA fica em
 * public/simulador/voz/<chave>.mp3 (scripts/simulador-voz.mts). Mudar um texto
 * aqui obriga a gerar o audio outra vez, senao a voz diz a frase antiga.
 *
 * Este ficheiro nao importa nada de proposito: o script de geracao le-o sem
 * arrastar o resto do simulador.
 */

export type Rede = 'MPESA' | 'EMOLA' | 'MKESH';

export const NOME_REDE: Record<Rede, string> = { MPESA: 'M-Pesa', EMOLA: 'e-Mola', MKESH: 'mKesh' };

export type Periodo = 'manha' | 'tarde' | 'noite';

export interface Chamada {
  id: string;
  titulo: string;
  /**
   * presenca: o 1 confirma; contribuicao: o 1 pede o PIN e paga;
   * mensagem: so se ouve, e a chamada termina sozinha.
   */
  tipo: 'presenca' | 'contribuicao' | 'mensagem';
  /** Hora a que toca todos os dias, em Maputo (HH:MM). Sem hora, so a pedido. */
  hora?: string;
  /** Saudacoes que so fazem sentido a uma parte do dia. */
  periodo?: Periodo;
  mensagem: string;
  /** O que a voz diz depois de confirmar (presenca). */
  confirmacao?: string;
  /** SMS que fica como comprovativo (presenca). */
  sms?: string;
  /** Valor da contribuicao. */
  pagamento?: { proposito: 'TITHE' | 'OFFERING'; valorCents: number };
}

const REPETIR = 'Prima 2 para ouvir de novo.';

export const CHAMADAS: Chamada[] = [
  // --------------------------------------------------------- mensagens
  {
    id: 'bom-dia',
    titulo: 'Bom dia',
    tipo: 'mensagem',
    periodo: 'manha',
    mensagem:
      'Bom dia! Aqui fala a Igreja NER. Que este dia seja cheio de paz, saúde e alegria para si e para a sua família. Deus o abençoe.',
  },
  {
    id: 'boa-tarde',
    titulo: 'Boa tarde',
    tipo: 'mensagem',
    periodo: 'tarde',
    mensagem:
      'Boa tarde! A Igreja NER deseja-lhe uma tarde tranquila e abençoada. Conte sempre connosco.',
  },
  {
    id: 'boa-noite',
    titulo: 'Boa noite',
    tipo: 'mensagem',
    periodo: 'noite',
    mensagem:
      'Boa noite! A Igreja NER deseja-lhe um bom descanso. Que Deus guarde a sua casa e a sua família esta noite.',
  },
  {
    id: 'palavra',
    titulo: 'Uma palavra para si',
    tipo: 'mensagem',
    mensagem:
      'Paz do Senhor. Uma palavra para si: o Senhor é o meu pastor, nada me faltará. Fique em paz e conte connosco.',
  },
  {
    id: 'boa-semana',
    titulo: 'Boa semana',
    tipo: 'mensagem',
    mensagem:
      'Olá! A Igreja NER deseja-lhe uma óptima semana, com força, saúde e muitas bênçãos no trabalho e em casa.',
  },
  {
    id: 'agradecimento',
    titulo: 'Obrigado',
    tipo: 'mensagem',
    mensagem:
      'Paz do Senhor. Queremos agradecer o seu carinho e a sua presença na nossa igreja. A sua família é muito importante para nós.',
  },

  // ---------------------------------------------------------- presenca
  {
    id: 'culto-domingo',
    titulo: 'Culto de domingo',
    tipo: 'presenca',
    hora: '08:00',
    mensagem: `Paz do Senhor. Este domingo, às 9 horas, há culto na igreja. Prima 1 para confirmar a presença e escutar o culto pelo seu telemóvel. ${REPETIR}`,
    confirmacao:
      'Presença confirmada. Às 9 horas vai receber uma chamada para escutar o culto. Deus o abençoe.',
    sms: 'Presença confirmada no culto de domingo, às 9h. Vai receber uma chamada para escutar o culto.',
  },
  {
    id: 'reuniao-oracao',
    titulo: 'Reunião de oração',
    tipo: 'presenca',
    hora: '17:00',
    mensagem: `Paz do Senhor. Esta quarta-feira, às 18 horas e 30, há reunião de oração. Prima 1 para confirmar a presença e acompanhar pelo seu telemóvel. ${REPETIR}`,
    confirmacao: 'Presença confirmada. Vai receber uma chamada quando a reunião começar.',
    sms: 'Presença confirmada na reunião de oração de quarta-feira, às 18h30.',
  },
  {
    id: 'estudo-biblico',
    titulo: 'Estudo bíblico',
    tipo: 'presenca',
    hora: '16:00',
    mensagem: `Paz do Senhor. Esta sexta-feira, às 17 horas, há estudo bíblico. Prima 1 para confirmar a presença e participar pelo seu telemóvel. ${REPETIR}`,
    confirmacao: 'Presença confirmada. Vai receber uma chamada quando o estudo começar.',
    sms: 'Presença confirmada no estudo bíblico de sexta-feira, às 17h.',
  },
  {
    id: 'conferencia-jovens',
    titulo: 'Conferência da juventude',
    tipo: 'presenca',
    hora: '10:00',
    mensagem: `Paz do Senhor. No sábado, às 14 horas, há conferência da juventude. Prima 1 para reservar o seu lugar. ${REPETIR}`,
    confirmacao: 'Lugar reservado. Vai receber um SMS com os detalhes.',
    sms: 'Lugar reservado na conferência da juventude, sábado às 14h. O bilhete paga-se no menu da igreja, em Encontros.',
  },
  {
    id: 'limpeza-bairro',
    titulo: 'Limpeza do bairro',
    tipo: 'presenca',
    hora: '07:30',
    mensagem: `Paz do Senhor. Amanhã, às 7 horas, a igreja organiza a limpeza do bairro. Prima 1 para confirmar que vai participar. ${REPETIR}`,
    confirmacao: 'Participação confirmada. Obrigado por servir a comunidade.',
    sms: 'Participação confirmada na limpeza do bairro, amanhã às 7h.',
  },
  {
    id: 'ensaio-coro',
    titulo: 'Ensaio do coro',
    tipo: 'presenca',
    mensagem: `Paz do Senhor. O coro ensaia este sábado, às 15 horas, para o culto de domingo. Prima 1 para confirmar que vem. ${REPETIR}`,
    confirmacao: 'Presença confirmada no ensaio. Até sábado.',
    sms: 'Presença confirmada no ensaio do coro, sábado às 15h.',
  },
  {
    id: 'visita-doentes',
    titulo: 'Visita aos doentes',
    tipo: 'presenca',
    mensagem: `Paz do Senhor. Na quinta-feira, às 10 horas, um grupo da igreja visita os irmãos doentes do bairro. Prima 1 para se juntar ao grupo. ${REPETIR}`,
    confirmacao: 'Obrigado. O grupo sai da igreja às 10 horas de quinta-feira.',
    sms: 'Juntou-se à visita aos doentes, quinta-feira às 10h, saída da igreja.',
  },

  // ------------------------------------------------------ contribuicao
  {
    id: 'oferta-templo',
    titulo: 'Oferta para o templo',
    tipo: 'contribuicao',
    mensagem: `Paz do Senhor. A igreja está a terminar a cobertura do templo. Prima 1 para contribuir com 100 meticais pela sua carteira móvel. ${REPETIR}`,
    pagamento: { proposito: 'OFFERING', valorCents: 10_000 },
  },
  {
    id: 'dizimo-mes',
    titulo: 'Dízimo do mês',
    tipo: 'contribuicao',
    mensagem: `Paz do Senhor. Este é o lembrete do dízimo do mês. Prima 1 para entregar 500 meticais pela sua carteira móvel. ${REPETIR}`,
    pagamento: { proposito: 'TITHE', valorCents: 50_000 },
  },
  {
    id: 'ajuda-familias',
    titulo: 'Ajuda às famílias',
    tipo: 'contribuicao',
    mensagem: `Paz do Senhor. Esta semana a igreja distribui cestas básicas a famílias necessitadas. Prima 1 para contribuir com 50 meticais. ${REPETIR}`,
    pagamento: { proposito: 'OFFERING', valorCents: 5_000 },
  },
];

/** Frases comuns a todas as chamadas. */
export const FALAS_GERAIS = {
  'pedir-pin': 'Digite os quatro números do PIN da sua carteira.',
  'pin-incorrecto': 'PIN incorrecto. Digite de novo os quatro números do PIN.',
  'opcao-invalida': 'Opção inválida. Prima 1 para continuar, ou 2 para ouvir de novo.',
  'pagamento-falhou': 'Não foi possível concluir o pagamento. Tente mais tarde.',
} as const;

export type FalaGeral = keyof typeof FALAS_GERAIS;

export function falaPagamento(chamada: Chamada, rede: Rede) {
  const meticais = chamada.pagamento!.valorCents / 100;
  return `Pagamento de ${meticais} meticais recebido por ${NOME_REDE[rede]}. Vai receber um SMS com o recibo. Deus o abençoe.`;
}

/** Todas as frases com a chave do seu audio -- e o que o script de voz gera. */
export function todasAsFalas(): { chave: string; texto: string }[] {
  const falas: { chave: string; texto: string }[] = [];
  for (const chamada of CHAMADAS) {
    falas.push({ chave: chamada.id, texto: chamada.mensagem });
    if (chamada.confirmacao) falas.push({ chave: `${chamada.id}-confirmacao`, texto: chamada.confirmacao });
    if (chamada.pagamento) {
      for (const rede of Object.keys(NOME_REDE) as Rede[]) {
        falas.push({ chave: `${chamada.id}-pago-${rede.toLowerCase()}`, texto: falaPagamento(chamada, rede) });
      }
    }
  }
  for (const [chave, texto] of Object.entries(FALAS_GERAIS)) falas.push({ chave, texto });
  return falas;
}
