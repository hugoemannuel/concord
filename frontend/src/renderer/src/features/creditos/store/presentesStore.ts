import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { useSettingsStore } from '../../settings/store/settingsStore'
import {
  CREDITS_GIFT,
  fetchUnseenGifts,
  markGiftsSeen,
  type CreditsEntry
} from '../api/creditos'
import { mergeGifts } from '../lib/presentesRecebidos'

/** Quantos presentes um "visto" marca de uma vez (o limite do servidor). */
const MAX_SEEN = 100

interface PresentesState {
  /** Os presentes recebidos ainda não vistos (a janela aparece com algum). */
  gifts: CreditsEntry[]
  /** Os não vistos do servidor (depois do login e quando o WS volta). */
  load: () => Promise<void>
  /** creditos:presente: o presente que acabou de chegar entra na janela. */
  handleWsEvent: (e: WsEvent) => void
  /** "Fechar": marca os mostrados como vistos no servidor e some. */
  dismiss: () => Promise<void>
  /** "Ver meus créditos": fecha (marcando) e abre Configurações → Créditos. */
  seeCredits: () => void
  reset: () => void
}

/**
 * O aviso "Você ganhou um presente!" de quem ganhou: um store só para ele
 * (o saldo e a recarga ficam no creditosStore).
 */
export const usePresentesStore = create<PresentesState>()((set, get) => {
  /** Já fechados nesta sessão: uma lista que chegue atrasada não os traz de volta. */
  const closed = new Set<number>()
  const add = (incoming: CreditsEntry[]): void => {
    const fresh = incoming.filter((g) => !closed.has(g.id))
    if (fresh.length) set({ gifts: mergeGifts(get().gifts, fresh) })
  }

  return {
    gifts: [],

    load: async () => {
      try {
        add(await fetchUnseenGifts())
      } catch {
        // Sem rede ou servidor antigo: tenta de novo na próxima abertura.
      }
    },

    handleWsEvent: (e) => {
      if (e.type === CREDITS_GIFT) add([e.payload as CreditsEntry])
    },

    dismiss: async () => {
      const ids = get()
        .gifts.map((g) => g.id)
        .slice(0, MAX_SEEN)
      if (ids.length === 0) return
      ids.forEach((id) => closed.add(id))
      set((s) => ({ gifts: s.gifts.filter((g) => !closed.has(g.id)) }))
      try {
        await markGiftsSeen(ids)
      } catch {
        // Some mesmo assim; sem o "visto" no servidor, volta na próxima abertura.
      }
    },

    seeCredits: () => {
      void get().dismiss()
      useSettingsStore.getState().openSettings('creditos')
    },

    reset: () => {
      closed.clear()
      set({ gifts: [] })
    }
  }
})
