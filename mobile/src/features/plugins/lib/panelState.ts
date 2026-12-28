// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/panelState.ts): aqui a página também pode cair.
/** Quanto esperar o iframe carregar antes de oferecer "Tentar de novo". */
export const LOAD_TIMEOUT_MS = 10000

/** left: a página guardada na Salinha tentou ir para outro endereço. */
export type PanelStatus = 'loading' | 'loaded' | 'failed' | 'left'
export interface PanelState {
  /** Vira a `key` do iframe: incrementar remonta. */
  attempt: number
  status: PanelStatus
}
/** crashed: o Android encerrou a página (faltou memória). */
export type PanelAction = 'loaded' | 'timeout' | 'retry' | 'left' | 'crashed'

export const initialPanelState: PanelState = { attempt: 0, status: 'loading' }

export function panelReducer(state: PanelState, action: PanelAction): PanelState {
  if (action === 'retry') return { attempt: state.attempt + 1, status: 'loading' }
  if (action === 'crashed') return { ...state, status: 'failed' }
  if (action === 'timeout') return state.status === 'loading' ? { ...state, status: 'failed' } : state
  return state.status === 'left' ? state : { ...state, status: action }
}

/** Agenda o aviso de demora; devolve o cancelamento. */
export function startLoadTimer(onTimeout: () => void): () => void {
  const id = setTimeout(onTimeout, LOAD_TIMEOUT_MS)
  return () => clearTimeout(id)
}
