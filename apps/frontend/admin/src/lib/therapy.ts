import 'server-only';

/**
 * A seccao de terapia, vista pela administracao.
 *
 * O QUE NAO ESTA AQUI E A PARTE IMPORTANTE.
 *
 * Nao ha leitura de consultas, de motivos nem de notas clinicas -- e nao e
 * esquecimento: o backend nao expoe nenhuma rota que as de a administracao da
 * igreja. Gerir a seccao nao e autorizacao clinica. Quem quiser acrescentar
 * aqui uma "lista de consultas" vai bater contra 404 em todas as rotas que
 * experimentar, e e assim que esta desenhado.
 *
 * O que a administracao faz e so isto: aprovar quem atende, pausar quem deixou
 * de atender e corrigir o que esta no perfil publico.
 */
import { api } from './api';
import { churchPath } from './church';
import type { Paginated, Therapist } from './types';

/**
 * Os psicologos que o site mostra.
 *
 * ATENCAO: so devolve os ACTIVE. A rota publica filtra por `status: 'ACTIVE'`
 * e a query nao aceita outro estado, por isso um voluntario acabado de
 * registar (PENDING) NAO aparece aqui -- e aprova-se pelo id, nao por uma
 * fila. A rota que falta no backend e um `?status=` nesta listagem.
 */
export async function listTherapists(): Promise<Therapist[]> {
  const pagina = await api<Paginated<Therapist>>(`${churchPath}/therapists?pageSize=100`);
  return pagina.data;
}

export function getTherapist(therapistId: string): Promise<Therapist> {
  return api<Therapist>(`${churchPath}/therapists/${therapistId}`);
}
