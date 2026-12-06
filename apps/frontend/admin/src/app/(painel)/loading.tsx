/**
 * Esqueleto entre navegacoes.
 *
 * Blocos com a forma do que vem a seguir -- cabecalho, fila de numeros,
 * tabela -- e nao um indicador a rodar: assim a pagina nao salta quando os
 * dados chegam, e quem navega ja sabe onde vai cair o que procura.
 */
export default function Loading() {
  return (
    <div className="animate-pulse">
      <div className="mb-6">
        <div className="h-8 w-48 rounded-sm bg-surface-container-high" />
        <div className="mt-2 h-4 w-80 max-w-full rounded-sm bg-surface-container" />
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((indice) => (
          <div
            key={indice}
            className="h-28 rounded-md border border-outline-variant bg-surface-container-low"
          />
        ))}
      </div>

      <div className="h-80 rounded-md border border-outline-variant bg-surface-container-low" />
    </div>
  );
}
