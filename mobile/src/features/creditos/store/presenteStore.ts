// Porte do desktop (frontend/src/renderer/src/features/creditos/store/presenteStore.ts).
import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { createTransfer } from '../api/creditos'
import type { PickedFriend } from '../lib/presente'
import { keyForReview, transferErrorMessage, type TransferKeyFor } from '../lib/transferir'
import { useCreditosStore } from './creditosStore'
import { useRecargaStore } from './recargaStore'

/**
 * form: amigo, pontos e mensagem → pay: como enviar → confirm ("Usar meus
 * pontos", sem desfazer) → done; ou buy: a compra para o amigo, nos passos
 * da recarga de presente (recargaStore).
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
   * os pontos (sobrevive a fechar e reabrir: um envio que falhou pode ter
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
  /** "Usar meus pontos" → confirmação; chave nova só com outro amigo ou valor. */
  review: (amountCents: number, message: string) => void
  /** "Comprar pontos para…": segue nos passos da recarga de presente. */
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

/** O código do erro do servidor (sem rede: nenhum). */
const codeOf = (err: unknown): string | undefined =>
  err instanceof ApiError ? err.code : undefined

/** A janela "Enviar presente": do próprio saldo ou comprando para o amigo. */
export const usePresenteStore = create<PresenteState>()((set, get) => ({
  ...INITIAL,
  key: '',
  keyFor: null,

  show: () => set({ ...INITIAL, open: true }),
  hide: () => {
    useRecargaStore.getState().hide()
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
    useRecargaStore.getState().buyGift(friend, amountCents, message)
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
    if (step === 'buy') useRecargaStore.getState().hide()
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
      const code = codeOf(err)
      set({ busy: false, error: transferErrorMessage(code) })
      // O saldo mudou (outro aparelho, um palpite, um estorno): a tela o mostra de novo.
      if (code === 'insufficient') void useCreditosStore.getState().load()
    }
  }
}))
