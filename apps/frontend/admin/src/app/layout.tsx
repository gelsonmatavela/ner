import type { Metadata, Viewport } from 'next';
import { Roboto_Flex } from 'next/font/google';
import './globals.css';

// Roboto e a tipografia do Material Design 3 -- a mesma da Platform.
const roboto = Roboto_Flex({
  variable: '--font-roboto-flex',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Painel · Igreja NER', template: '%s · Painel NER' },
  description: 'Gestao da Igreja NER: receitas, catalogo, beneficiarios e liquidacoes.',
  /*
   * Um painel de gestao nao tem nada que fazer num motor de busca, e a pagina
   * de entrada indexada so convida a tentativas de login. `noindex` nao e
   * seguranca -- e boa educacao para com os robots que obedecem.
   */
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f150f' },
  ],
};

/**
 * O painel segue a preferencia do sistema e nao tem botao de tema, ao
 * contrario da Platform. Quem trabalha o dia inteiro num painel ja escolheu
 * claro ou escuro no sistema operativo; repetir a escolha aqui so
 * acrescentaria um estado para sincronizar.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt" className={`${roboto.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
