'use client';

import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Quando uma pagina do painel rebenta.
 *
 * NAO mostra `error.message`: em producao o Next substitui-a por um texto
 * generico, e em desenvolvimento pode trazer caminhos e detalhes do servidor.
 * O que e util a quem esta a trabalhar e o `digest` -- e o que aparece
 * tambem nos registos do servidor, e e por ele que se encontra a excepcao.
 *
 * Os erros esperados -- API em baixo, 403, 404 -- nao chegam aqui: sao
 * apanhados em cada pagina e mostrados em contexto. Isto e para o resto.
 */
export default function PainelError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <AlertTriangle className="mx-auto size-10 text-error" aria-hidden />

      <h1 className="mt-4 text-headline-small text-on-surface">Alguma coisa falhou</h1>

      <p className="mt-2 text-body-medium text-on-surface-variant">
        Esta pagina nao conseguiu carregar. Tente outra vez; se continuar, aponte o codigo abaixo a
        quem mantem a plataforma.
      </p>

      {error.digest ? (
        <p className="mt-3 text-body-small text-on-surface-variant">
          Codigo: <code>{error.digest}</code>
        </p>
      ) : null}

      <Button onClick={reset} variant="outlined" className="mt-6">
        Tentar outra vez
      </Button>
    </div>
  );
}
