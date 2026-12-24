/** Quanto esperar o iframe carregar antes de oferecer "Tentar de novo". */
export const LOAD_TIMEOUT_MS = 10000

/** left: a página guardada na Salinha levou o iframe para outro endereço. */
export type PanelStatus = 'loading' | 'loaded' | 'failed' | 'left'
export interface PanelState {
  /** Vira a `key` do iframe: incrementar remonta. */
  attempt: number
  status: PanelStatus
}
export type PanelAction = 'loaded' | 'timeout' | 'retry' | 'reloaded'

export const initialPanelState: PanelState = { attempt: 0, status: 'loading' }

export function panelReducer(state: PanelState, action: PanelAction): PanelState {
  if (action === 'retry') return { attempt: state.attempt + 1, status: 'loading' }
  if (action === 'timeout') return state.status === 'loading' ? { ...state, status: 'failed' } : state
  // O segundo carregamento do mesmo iframe só acontece se a página navegou.
  if (action === 'reloaded') return state.status === 'loaded' ? { ...state, status: 'left' } : { ...state, status: 'loaded' }
  return { ...state, status: 'loaded' }
}

/** Agenda o aviso de demora; devolve o cancelamento. */
export function startLoadTimer(onTimeout: () => void): () => void {
  const id = setTimeout(onTimeout, LOAD_TIMEOUT_MS)
  return () => clearTimeout(id)
}
