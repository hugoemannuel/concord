import { create } from 'zustand'
import type { PickedFriend } from '../lib/presente'
import { useCreditosStore } from './creditosStore'

/**
 * form: amigo, pontos e mensagem → buy: a compra para o amigo, nos passos
 * da recarga de presente (creditosStore). Mandar do próprio saldo não existe.
 */
export type PresenteStep = 'form' | 'buy'

interface PresenteState {
  open: boolean
  step: PresenteStep
  friend: PickedFriend | null
  amountCents: number
  message: string
  error: string | null
  show: () => void
  hide: () => void
  pickFriend: (friend: PickedFriend | null) => void
  /** Formulário → a compra do presente (exige o amigo). */
  choose: (amountCents: number, message: string) => void
  /** Da compra de volta ao formulário (a compra em andamento é esquecida). */
  back: () => void
}

const INITIAL = {
  open: false,
  step: 'form' as PresenteStep,
  friend: null,
  amountCents: 0,
  message: '',
  error: null
}

/** A janela "Enviar presente": comprar pontos para um amigo. */
export const usePresenteStore = create<PresenteState>()((set, get) => ({
  ...INITIAL,

  show: () => set({ ...INITIAL, open: true }),
  hide: () => {
    useCreditosStore.getState().hide()
    set(INITIAL)
  },

  pickFriend: (friend) => set({ friend, error: null }),

  choose: (amountCents, message) => {
    const friend = get().friend
    if (!friend) return set({ error: 'Escolha um amigo.' })
    set({ amountCents, message, step: 'buy', error: null })
    useCreditosStore.getState().buyGift(friend, amountCents, message)
  },

  back: () => {
    if (get().step === 'buy') useCreditosStore.getState().hide()
    set({ step: 'form', error: null })
  }
}))
