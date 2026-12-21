import { create } from 'zustand'
import { confirmAgeGate, getAgeGate, undoAgeGate, type AgeGateState } from '../api/ageGate'

/** Evento do servidor quando a minha situação muda (outro aparelho, data de nascimento). */
export const AGE_GATE_EVENT = 'age_gate:update'

interface AgeGateStore {
  state: AgeGateState | null
  /** A última consulta falhou. */
  failed: boolean
  load: () => Promise<void>
  confirm: () => Promise<void>
  undo: () => Promise<void>
  apply: (state: AgeGateState) => void
  /** Saiu da conta: a confirmação não vale para a próxima. */
  reset: () => void
}

export const useAgeGateStore = create<AgeGateStore>()((set) => {
  // Muda no reset: a resposta que chega depois de sair da conta é descartada.
  let session = 0
  const run = async (call: () => Promise<AgeGateState>): Promise<void> => {
    const mine = session
    const state = await call()
    if (mine === session) set({ state, failed: false })
  }
  return {
    state: null,
    failed: false,
    load: () => run(getAgeGate).catch(() => set({ failed: true })),
    confirm: () => run(confirmAgeGate),
    undo: () => run(undoAgeGate),
    apply: (state) => set({ state, failed: false }),
    reset: () => {
      session++
      set({ state: null, failed: false })
    }
  }
})
