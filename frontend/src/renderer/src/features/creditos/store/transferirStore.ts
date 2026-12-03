import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { createTransfer } from '../api/creditos'
import { newTransferKey, transferErrorMessage, type PickedFriend } from '../lib/transferir'
import { useCreditosStore } from './creditosStore'

export type TransferirStep = 'form' | 'confirm' | 'done'

interface TransferirState {
  open: boolean
  step: TransferirStep
  friend: PickedFriend | null
  amountCents: number
  message: string
  /** Chave de repetição do envio em confirmação (nova a cada revisão). */
  key: string
  busy: boolean
  error: string | null
  show: () => void
  hide: () => void
  pickFriend: (friend: PickedFriend | null) => void
  /** Formulário → confirmação, com uma chave nova. */
  review: (amountCents: number, message: string) => void
  back: () => void
  send: () => Promise<void>
}

const INITIAL = {
  open: false,
  step: 'form' as TransferirStep,
  friend: null,
  amountCents: 0,
  message: '',
  key: '',
  busy: false,
  error: null
}

/** A janela "Transferir": amigo e valor → confirmação → enviado. Sem desfazer. */
export const useTransferirStore = create<TransferirState>()((set, get) => ({
  ...INITIAL,

  show: () => set({ ...INITIAL, open: true }),
  hide: () => set(INITIAL),

  pickFriend: (friend) => set({ friend, error: null }),

  review: (amountCents, message) => {
    if (!get().friend) return set({ error: 'Escolha um amigo.' })
    set({ amountCents, message, key: newTransferKey(), step: 'confirm', error: null })
  },

  back: () => set({ step: 'form', error: null }),

  send: async () => {
    const { friend, amountCents, message, key, busy } = get()
    if (!friend || busy) return
    set({ busy: true, error: null })
    try {
      await createTransfer({ to_user_id: friend.id, amount_cents: amountCents, message, key })
      set({ step: 'done', busy: false })
      // O aviso do WS também chega; isto cobre o aviso perdido.
      void useCreditosStore.getState().load()
    } catch (err) {
      const code = err instanceof ApiError ? err.code : undefined
      set({ busy: false, error: transferErrorMessage(code) })
    }
  }
}))
