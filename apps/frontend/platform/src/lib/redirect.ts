/**
 * Destino de redireccionamento depois de entrar ou criar conta.
 *
 * So caminhos internos passam. Sem esta verificacao,
 * `/entrar?redirect=https://parecido-com-a-ner.mz` levava quem acabou de
 * entrar para fora do site, para uma pagina que pode imitar esta e pedir a
 * palavra-passe outra vez. E uma linha de codigo a separar um login de um
 * roubo de credenciais.
 */
export function safeRedirectTarget(value: string | string[] | undefined): string {
  const destino = Array.isArray(value) ? value[0] : value;
  if (typeof destino !== 'string' || destino === '') return '/';

  // `//outro-sitio.mz` e um URL absoluto com o protocolo da pagina actual --
  // parece um caminho interno e nao e.
  if (!destino.startsWith('/') || destino.startsWith('//')) return '/';

  // `\` e normalizado para `/` por alguns browsers, o que torna `/\outro.mz`
  // noutro caminho para fora.
  if (destino.includes('\\')) return '/';

  return destino;
}
