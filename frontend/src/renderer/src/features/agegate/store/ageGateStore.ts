import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { confirmAgeGate, getAgeGate, undoAgeGate, type AgeGateState } from '../api/ageGate'

/** Evento do servidor quando a minha situação muda (outro aparelho, data de nascimento). */
export const AGE_GATE_EVENT = 'age_gate:update'

interface AgeGateStore {
  /** De quem é o estado (trocar de conta zera). */
  ownerId: string | null
  state: AgeGateState | null
  /** A última consulta falhou e não há estado guardado. */
  failed: boolean
  /** Consulta o servidor; o estado guardado continua valendo enquanto isso. */
  load: () => Promise<void>
  /** Já confirmei? Consulta se ainda não sei. */
  isAdult: () => Promise<boolean>
  confirm: () => Promise<void>
  undo: () => Promise<void>
  handleWsEvent: (event: WsEvent) => void
}

const meId = (): string | null => useAuthStore.getState().user?.id ?? null

export const useAgeGateStore = create<AgeGateStore>()((set, get) => {
  // Resposta que chega depois de trocar de conta não vale para a conta nova.
  const run = async (call: () => Promise<AgeGateState>): Promise<void> => {
    const owner = meId()
    if (get().ownerId !== owner) set({ ownerId: owner, state: null, failed: false })
    const state = await call()
    if (meId() === owner) set({ ownerId: owner, state, failed: false })
  }
  return {
    ownerId: null,
    state: null,
    failed: false,
    load: () => run(getAgeGate).catch(() => set({ failed: true })),
    isAdult: async () => {
      if (get().ownerId !== meId() || !get().state) await get().load()
      return get().state?.status === 'confirmed'
    },
    confirm: () => run(confirmAgeGate),
    undo: () => run(undoAgeGate),
    handleWsEvent: (event) => {
      set({ ownerId: meId(), state: event.payload as AgeGateState, failed: false })
    }
  }
})
