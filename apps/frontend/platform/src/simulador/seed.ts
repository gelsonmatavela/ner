/**
 * Configuracao do simulador que nao vem da API.
 *
 * Artigos, musica e encontros sao o catalogo real da igreja (seed do backend).
 * So os trabalhos sao do simulador: o backend ainda nao tem a lista de
 * servicos, por isso cada trabalho pago vira um item de servico na hora.
 */
import { listBeneficiaries, listCatalog, type Beneficiary } from './api';

/** Trabalhos que se podem pedir pelo *0001#, com preco fixo. */
export const TIPOS_TRABALHO = [
  { nome: 'Reparações', precoCents: 50_000 },
  { nome: 'Electricidade', precoCents: 80_000 },
  { nome: 'Explicações', precoCents: 30_000 },
  { nome: 'Lavar roupa', precoCents: 20_000 },
  { nome: 'Limpar quintal', precoCents: 25_000 },
  { nome: 'Lavrar machamba', precoCents: 100_000 },
];

/** Parte do irmao num trabalho, em percentagem. O resto fica para a igreja. */
export const PCT_IRMAO = Number(process.env.SIMULADOR_PCT_IRMAO ?? 75);

let igreja: Beneficiary | null = null;

/** O beneficiario "Igreja" (criado pelo seed do backend). */
export async function beneficiarioIgreja(): Promise<Beneficiary> {
  if (igreja) return igreja;
  const encontrado = (await listBeneficiaries()).find((item) => item.isChurchDefault);
  if (!encontrado) throw new Error('A igreja ainda nao tem beneficiario. Corra o seed do backend.');
  igreja = encontrado;
  return encontrado;
}

/**
 * Verifica, antes de abrir o menu, que a API responde e que a sessao da
 * tesouraria abre. Falhar aqui da um erro claro no telemovel em vez de a meio
 * de um pagamento.
 */
export async function garantirDados(): Promise<void> {
  await Promise.all([listCatalog(), beneficiarioIgreja()]);
}
