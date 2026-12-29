// Cópia do desktop (frontend/src/renderer/src/features/creditos/store/pendentesStore.ts): mantenha os dois iguais.
import { create } from 'zustand'
import { cancelTopUp } from '../api/creditos'
import { CANCEL_ERROR } from '../lib/metodos'
import { useCreditosStore } from './creditosStore'

interface PendentesState {
  /** A recarga cuja confirmação de cancelar está aberta (null = nenhuma). */
  confirming: string | null
  busy: boolean
  error: string | null
  /** "Cancelar" na linha: abre a confirmação. */
  ask: (id: string) => void
  /** "Voltar" da confirmação (e o estado limpo). */
  dismiss: () => void
  /** Confirma: cancela no servidor e atualiza a lista (sem outro aviso). */
  cancel: () => Promise<void>
}

const IDLE = { confirming: null, busy: false, error: null }

/** "Pagamentos pendentes": a confirmação e o cancelamento de uma recarga pendente. */
export const usePendentesStore = create<PendentesState>()((set, get) => ({
  ...IDLE,

  ask: (id) => set({ ...IDLE, confirming: id }),
  dismiss: () => set(IDLE),

  cancel: async () => {
    const { confirming: id, busy } = get()
    if (!id || busy) return
    set({ busy: true, error: null })
    try {
      await cancelTopUp(id)
      set(IDLE)
      // Sai da lista; se o dinheiro já tinha chegado, o saldo aparece.
      await useCreditosStore.getState().load()
    } catch {
      set({ busy: false, error: CANCEL_ERROR })
    }
  }
}))
