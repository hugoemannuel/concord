import { safeAuthorizePath } from './authorizeRequest'

export interface PendingAuthorizeDeps {
  inCall(): boolean
  navigate(path: string): void
  /** Avisa que o pedido vai esperar a chamada terminar. */
  warn(): void
}

export interface PendingAuthorize {
  /** Chegou um pedido por salinha://autorizar. */
  offer(raw: string | null): void
  /** A chamada mudou: abre o pedido que esperava, se já dá. */
  flush(): void
}

/**
 * Abre no aplicativo o pedido de um programa. A página fica fora da casca do
 * app, e sair da casca encerra a chamada; como qualquer site pode abrir o link,
 * em chamada o pedido espera ela terminar.
 */
export function createPendingAuthorize(deps: PendingAuthorizeDeps): PendingAuthorize {
  let waiting: string | null = null
  const flush = (): void => {
    if (!waiting || deps.inCall()) return
    const path = waiting
    waiting = null
    deps.navigate(path)
  }
  return {
    offer(raw) {
      const path = safeAuthorizePath(raw)
      if (!path) return
      waiting = path
      if (deps.inCall()) deps.warn()
      flush()
    },
    flush
  }
}
