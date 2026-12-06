'use server';

/**
 * O que a administracao da igreja pode fazer na seccao de terapia.
 *
 * Isto e tudo: registar um voluntario, mudar-lhe o estado e corrigir-lhe o
 * perfil publico. Nao ha -- e nao pode haver -- accoes sobre consultas. O
 * motivo pelo qual alguem pediu ajuda e do paciente e do psicologo que o
 * atende; ser administrador da igreja nao e autorizacao clinica.
 */
import { revalidatePath } from 'next/cache';
import { parseMoney } from '@igreja/shared';
import type { FormState } from '@/app/actions/revenue';
import { api, errorMessage, fieldErrors } from '@/lib/api';
import { churchPath } from '@/lib/church';
import type { Therapist, TherapistStatus } from '@/lib/types';
import { readBool, readInt, readList, readText } from '@/lib/utils';

function falha(error: unknown, fallback: string): FormState {
  const fields = fieldErrors(error);
  return { error: errorMessage(error, fallback), ...(fields ? { fields } : {}) };
}

/**
 * Regista um psicologo voluntario.
 *
 * O `userId` e pedido em bruto porque a API nao tem rota nenhuma para
 * procurar pessoas -- nao ha `GET /users`. Enquanto nao houver, o id sai do
 * Prisma Studio ou da base de dados. Nao vale a pena esconder isso atras de
 * um campo bonito: o caminho e esse, e e melhor que esteja escrito.
 *
 * O perfil nasce PENDING (valor por omissao do Prisma) e so aparece no site
 * depois de aprovado aqui.
 */
export async function createTherapistAction(_state: FormState, form: FormData): Promise<FormState> {
  const userId = readText(form, 'userId');
  const displayName = readText(form, 'displayName');
  const headline = readText(form, 'headline');
  const bio = readText(form, 'bio');
  const licenseRef = readText(form, 'licenseRef');
  const sessionMinutes = readInt(form, 'sessionMinutes') ?? 50;
  const preco = readText(form, 'price');

  if (!userId) return { error: 'Falta o identificador da conta desta pessoa.' };
  if (!displayName) return { error: 'Escreva o nome que aparece no site.' };

  const priceCents = preco === '' ? 0 : parseMoney(preco);
  if (priceCents === null || priceCents < 0) {
    return {
      error: 'Preco invalido.',
      fields: { price: 'Escreva um valor como 500,00, ou deixe vazio se nao cobra.' },
    };
  }

  let perfil: Therapist;
  try {
    perfil = await api<Therapist>(`${churchPath}/therapists`, {
      method: 'POST',
      body: {
        userId,
        displayName,
        sessionMinutes,
        priceCents,
        acceptsUrgent: readBool(form, 'acceptsUrgent'),
        specialties: readList(form, 'specialties'),
        languages: readList(form, 'languages').length > 0 ? readList(form, 'languages') : ['pt'],
        ...(headline ? { headline } : {}),
        ...(bio ? { bio } : {}),
        ...(licenseRef ? { licenseRef } : {}),
      },
    });
  } catch (error) {
    return falha(error, 'Nao foi possivel registar o voluntario.');
  }

  revalidatePath('/terapia');

  /*
   * O identificador vai na mensagem porque e a UNICA vez que ele aparece.
   * O perfil nasce por aprovar, e a listagem so devolve quem ja atende -- se
   * esta linha se perder, activa-lo passa a exigir ir a base de dados.
   */
  return {
    success: `${displayName} registado, por aprovar. Identificador do perfil: ${perfil.id}`,
  };
}

/**
 * Aprova, pausa ou desactiva um voluntario.
 *
 * Accao separada da edicao do perfil de proposito: mudar o estado e a unica
 * coisa aqui que o psicologo NAO pode fazer a si proprio (o backend exige
 * CHURCH_ADMIN so para o `status`), e misturar as duas num formulario so
 * tornava invisivel qual dos campos obriga a esse papel.
 */
export async function setTherapistStatusAction(form: FormData): Promise<void> {
  const therapistId = readText(form, 'therapistId');
  const status = readText(form, 'status') as TherapistStatus;

  if (!therapistId || !status) return;

  await api<Therapist>(`${churchPath}/therapists/${therapistId}`, {
    method: 'PATCH',
    body: { status },
  });

  revalidatePath('/terapia');
}

/** Corrige o que aparece no perfil publico e quanto custa a sessao. */
export async function updateTherapistAction(_state: FormState, form: FormData): Promise<FormState> {
  const therapistId = readText(form, 'therapistId');
  const displayName = readText(form, 'displayName');
  const headline = readText(form, 'headline');
  const sessionMinutes = readInt(form, 'sessionMinutes');
  const preco = readText(form, 'price');

  if (!therapistId) return { error: 'Psicologo em falta.' };

  const priceCents = preco === '' ? 0 : parseMoney(preco);
  if (priceCents === null || priceCents < 0) {
    return { error: 'Preco invalido.', fields: { price: 'Escreva um valor como 500,00.' } };
  }

  try {
    await api<Therapist>(`${churchPath}/therapists/${therapistId}`, {
      method: 'PATCH',
      body: {
        priceCents,
        acceptsUrgent: readBool(form, 'acceptsUrgent'),
        specialties: readList(form, 'specialties'),
        ...(displayName ? { displayName } : {}),
        // String vazia e enviada: e assim que se APAGA uma frase de
        // apresentacao. Omiti-la deixava o texto antigo no site para sempre.
        headline,
        ...(sessionMinutes !== null ? { sessionMinutes } : {}),
      },
    });
  } catch (error) {
    return falha(error, 'Nao foi possivel guardar o perfil.');
  }

  revalidatePath('/terapia');
  return { success: 'Perfil actualizado.' };
}
