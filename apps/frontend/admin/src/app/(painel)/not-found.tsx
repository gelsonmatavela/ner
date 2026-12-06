import { LinkButton } from '@/components/ui/button';

export default function NaoEncontrado() {
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <h1 className="text-headline-small text-on-surface">Nao encontrado</h1>
      <p className="mt-2 text-body-medium text-on-surface-variant">
        Este registo nao existe, ou foi removido.
      </p>
      <LinkButton href="/" variant="outlined" className="mt-6">
        Voltar ao resumo
      </LinkButton>
    </div>
  );
}
