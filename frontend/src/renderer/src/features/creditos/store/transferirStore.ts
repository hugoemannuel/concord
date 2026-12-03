import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { createTransfer } from '../api/creditos'
import {
  keyForReview,
  transferErrorMessage,
  type PickedFriend,
  type TransferKeyFor
} from '../lib/transferir'
import { useCreditosStore } from './creditosStore'

export type TransferirStep = 'form' | 'confirm' | 'done'

interface TransferirState {
  open: boolean
  step: TransferirStep
  friend: PickedFriend | null
  amountCents: number
  message: string
  /**
   * Chave de repetição do envio: a mesma até dar certo ou mudar o amigo ou
   * o valor (sobrevive a fechar e reabrir: um envio que falhou pode ter
   * chegado ao servidor, e a nova tentativa não manda de novo).
   */
  key: string
  /** Para qual amigo e valor a chave foi gerada. */
  keyFor: TransferKeyFor | null
  busy: boolean
  error: string | null
  show: () => void
  hide: () => void
  pickFriend: (friend: PickedFriend | null) => void
  /** Formulário → confirmação; chave nova só com outro amigo ou valor. */
  review: (amountCents: number, message: string) => void
  /** Confirmação → formulário (não enquanto envia). */
  back: () => void
  send: () => Promise<void>
}

/** A tela limpa; a chave (key, keyFor) fica de fora. */
const INITIAL = {
  open: false,
  step: 'form' as TransferirStep,
  friend: null,
  amountCents: 0,
  message: '',
  busy: false,
  error: null
}

/** A janela "Transferir": amigo e valor → confirmação → enviado. Sem desfazer. */
export const useTransferirStore = create<TransferirState>()((set, get) => ({
  ...INITIAL,
  key: '',
  keyFor: null,

  show: () => set({ ...INITIAL, open: true }),
  hide: () => set(INITIAL),

  pickFriend: (friend) => set({ friend, error: null }),

  review: (amountCents, message) => {
    const { friend, key, keyFor } = get()
    if (!friend) return set({ error: 'Escolha um amigo.' })
    const next = keyForReview({ key, keyFor }, friend.id, amountCents)
    set({ amountCents, message, ...next, step: 'confirm', error: null })
  },

  back: () => {
    if (!get().busy) set({ step: 'form', error: null })
  },

  send: async () => {
    const { friend, amountCents, message, key, busy } = get()
    if (!friend || busy) return
    set({ busy: true, error: null })
    // A janela pode ter sido fechada e reaberta para outro envio: a resposta
    // de uma chave que não é mais a da loja não vale para ela.
    const current = (): boolean => get().key === key
    try {
      await createTransfer({ to_user_id: friend.id, amount_cents: amountCents, message, key })
      if (!current()) return
      set({ step: 'done', busy: false, key: '', keyFor: null })
      // O aviso do WS também chega; isto cobre o aviso perdido.
      void useCreditosStore.getState().load()
    } catch (err) {
      if (!current()) return
      const code = err instanceof ApiError ? err.code : undefined
      set({ busy: false, error: transferErrorMessage(code) })
    }
  }
}))
