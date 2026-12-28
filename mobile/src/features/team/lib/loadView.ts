// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/loadView.ts): mantenha os dois iguais.
// Decisão do hook useLoad, pura: o que mostrar dado o que já voltou do servidor.

export type LoadState<T> =
  { status: 'loading' } | { status: 'error'; error: unknown } | { status: 'ready'; data: T }

/** O que voltou do servidor: de que chave e de que "recarregar" (versão). */
export interface LoadEntry<T> {
  key: string
  version: number
  state: LoadState<T>
}

const LOADING = { status: 'loading' } as const

/**
 * Resposta de outra chave é velha e não aparece (carregando). Da mesma chave,
 * o dado fica na tela; `busy` até chegar a resposta do último "recarregar".
 */
export function loadView<T>(
  entry: LoadEntry<T> | null,
  key: string | null,
  version: number
): { state: LoadState<T>; busy: boolean } {
  const fresh = entry !== null && entry.key === key
  return {
    state: fresh ? entry.state : LOADING,
    busy: key !== null && !(fresh && entry.version === version)
  }
}
