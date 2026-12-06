import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/forms/login-form';

export const metadata: Metadata = { title: 'Entrar' };

export default function EntrarPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-container-lowest px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <h1 className="text-headline-small text-on-surface">Igreja NER</h1>
          <p className="mt-1 text-body-medium text-on-surface-variant">
            Painel de gestao. Entre com a conta da igreja.
          </p>
        </div>

        {/*
          O formulario le `?redirect=` com `useSearchParams`, que so existe no
          pedido -- por isso a fronteira de Suspense. Sem ela a rota deixava de
          poder ser estatica e o build avisava.
        */}
        <Suspense fallback={<div className="h-80" />}>
          <LoginForm />
        </Suspense>

        <p className="mt-8 text-body-small text-on-surface-variant">
          O painel e para tesouraria e administracao. Quem so participa na vida da igreja entra pelo
          site.
        </p>
      </div>
    </div>
  );
}
