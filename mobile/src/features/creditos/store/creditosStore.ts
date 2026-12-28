// Porte do desktop (frontend/src/renderer/src/features/creditos/store/creditosStore.ts): aqui só o saldo e o extrato; a compra fica no recargaStore.
import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { PALPITE_POINTS } from '../../palpites/api/palpites'
import { CREDITS_BALANCE, ENTRIES_PAGE, fetchCredits, fetchEntries, type CreditsView } from '../api/creditos'

interface CreditosState {
  /** null: ainda não carregou (ou sem rede na primeira vez). */
  view: CreditsView | null
  /** A última carga falhou (a tela avisa enquanto não há `view`). */
  failed: boolean
  /** O extrato já chegou ao fim (a última página veio menor que 20). */
  entriesDone: boolean
  loadingMore: boolean
  /** A próxima página não veio: a lista avisa e o botão tenta de novo. */
  moreFailed: boolean
  load: () => Promise<void>
  loadMore: () => Promise<void>
  /** creditos:saldo e palpite:pontos: o saldo novo na hora. */
  handleWsEvent: (e: WsEvent) => void
  reset: () => void
}

const INITIAL = { view: null, failed: false, entriesDone: true, loadingMore: false, moreFailed: false }

/**
 * O saldo novo: creditos:saldo e palpite:pontos são o mesmo saldo (os pontos dos palpites são os comprados).
 * Servidor antigo manda o palpite:pontos sem balance_cents (eram saldos separados): null.
 */
function balanceFrom(e: WsEvent): number | null {
  if (e.type !== CREDITS_BALANCE && e.type !== PALPITE_POINTS) return null
  const cents = (e.payload as { balance_cents?: unknown }).balance_cents
  return typeof cents === 'number' ? cents : null
}

/** Saldo e extrato dos pontos, em dia em qualquer tela. */
export const useCreditosStore = create<CreditosState>()((set, get) => {
  const refreshEntries = async (): Promise<void> => {
    try {
      const entries = await fetchEntries(0)
      set((s) => ({ view: s.view && { ...s.view, entries }, entriesDone: entries.length < ENTRIES_PAGE, moreFailed: false }))
    } catch {
      // Fica com o que tinha.
    }
  }

  return {
    ...INITIAL,

    load: async () => {
      try {
        const view = await fetchCredits()
        set({ view, failed: false, entriesDone: view.entries.length < ENTRIES_PAGE, moreFailed: false })
      } catch {
        // Sem rede: fica com o que tinha.
        set({ failed: true })
      }
    },

    loadMore: async () => {
      const last = get().view?.entries.at(-1)
      if (!last || get().entriesDone || get().loadingMore) return
      set({ loadingMore: true, moreFailed: false })
      try {
        const more = await fetchEntries(last.id)
        // O extrato pode ter sido relido do começo enquanto a página vinha: aí ela não encaixa mais.
        const entries = get().view?.entries ?? []
        if (entries.at(-1)?.id !== last.id) return
        set((s) => ({ view: s.view && { ...s.view, entries: [...entries, ...more] }, entriesDone: more.length < ENTRIES_PAGE }))
      } catch {
        set({ moreFailed: true })
      } finally {
        set({ loadingMore: false })
      }
    },

    handleWsEvent: (e) => {
      const cents = balanceFrom(e)
      if (cents === null) return
      if (!get().view) return void get().load()
      set((s) => ({ view: s.view && { ...s.view, balance_cents: cents } }))
      void refreshEntries()
    },

    reset: () => set(INITIAL)
  }
})
