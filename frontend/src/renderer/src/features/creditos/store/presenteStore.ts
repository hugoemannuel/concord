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

/**
 * form: amigo, valor e mensagem → pay: como enviar → confirm (meus
 * créditos, sem desfazer) → done; ou buy: a compra para o amigo, nos passos
 * da recarga (creditosStore).
 */
export type PresenteStep = 'form' | 'pay' | 'confirm' | 'done' | 'buy'

interface PresenteState {
  open: boolean
  step: PresenteStep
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
  /** Formulário → como enviar (exige o amigo). */
  choose: (amountCents: number, message: string) => void
  /** "Usar meus créditos" → confirmação; chave nova só com outro amigo ou valor. */
  review: (amountCents: number, message: string) => void
  /** "Comprar créditos para…": segue nos passos da recarga de presente. */
  buy: () => void
  /** Um passo para trás (não enquanto envia); da compra, esquece a recarga. */
  back: () => void
  send: () => Promise<void>
}

/** A tela limpa; a chave (key, keyFor) fica de fora. */
const INITIAL = {
  open: false,
  step: 'form' as PresenteStep,
  friend: null,
  amountCents: 0,
  message: '',
  busy: false,
  error: null
}

/** O passo anterior de cada passo ("Voltar"). */
const PREVIOUS: Record<PresenteStep, PresenteStep> = {
  form: 'form',
  pay: 'form',
  confirm: 'pay',
  buy: 'pay',
  done: 'done'
}

/** A janela "Enviar presente": um fluxo só, com as duas formas de pagar. */
export const usePresenteStore = create<PresenteState>()((set, get) => ({
  ...INITIAL,
  key: '',
  keyFor: null,

  show: () => set({ ...INITIAL, open: true }),
  hide: () => {
    useCreditosStore.getState().hide()
    set(INITIAL)
  },

  pickFriend: (friend) => set({ friend, error: null }),

  choose: (amountCents, message) => {
    if (!get().friend) return set({ error: 'Escolha um amigo.' })
    set({ amountCents, message, step: 'pay', error: null })
  },

  buy: () => {
    const { friend, amountCents, message } = get()
    if (!friend) return
    set({ step: 'buy', error: null })
    useCreditosStore.getState().buyGift(friend, amountCents, message)
  },

  review: (amountCents, message) => {
    const { friend, key, keyFor } = get()
    if (!friend) return set({ error: 'Escolha um amigo.' })
    const next = keyForReview({ key, keyFor }, friend.id, amountCents)
    set({ amountCents, message, ...next, step: 'confirm', error: null })
  },

  back: () => {
    const { busy, step } = get()
    if (busy) return
    if (step === 'buy') useCreditosStore.getState().hide()
    set({ step: PREVIOUS[step], error: null })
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
