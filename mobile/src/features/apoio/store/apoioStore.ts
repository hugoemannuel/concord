import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import type { WsEvent } from '../../../shared/api/ws'
import {
  APOIO_PAID,
  APOIO_UPDATE,
  createDonation,
  fetchApoio,
  fetchDonation,
  type ApoioCharge,
  type ApoioRankEntry,
  type ApoioView
} from '../api/apoio'
import { errorMessage, EXPIRED_MESSAGE } from '../lib/apoio'

export type ApoioStep = 'amount' | 'pix' | 'paid'

interface ApoioState {
  /** null: sem campanha ligada (ou ainda não carregou). */
  view: ApoioView | null
  open: boolean
  step: ApoioStep
  charge: ApoioCharge | null
  paidPosition: number
  busy: boolean
  error: string | null
  load: () => Promise<void>
  show: () => void
  hide: () => void
  donate: (amountCents: number) => Promise<void>
  /** Confere a cobrança aberta (rede de segurança se o aviso do WS se perder). */
  poll: () => Promise<void>
  handleWsEvent: (e: WsEvent) => void
  reset: () => void
}

const FLOW = { step: 'amount' as ApoioStep, charge: null, paidPosition: 0, busy: false, error: null }
const INITIAL = { view: null, open: false, ...FLOW }

export const useApoioStore = create<ApoioState>()((set, get) => {
  const paid = (position: number): void => {
    set({ step: 'paid', paidPosition: position })
    void get().load()
  }

  return {
    ...INITIAL,

    load: async () => {
      try {
        set({ view: await fetchApoio() })
      } catch {
        // Sem rede: fica com o que tinha.
      }
    },

    show: () => set({ open: true }),
    hide: () => set({ open: false, ...FLOW }),

    donate: async (amountCents) => {
      set({ busy: true, error: null })
      try {
        set({ charge: await createDonation(amountCents), step: 'pix', busy: false })
      } catch (err) {
        set({ busy: false, error: errorMessage(err instanceof ApiError ? err.code : undefined) })
      }
    },

    poll: async () => {
      const charge = get().charge
      if (!charge || get().step !== 'pix') return
      try {
        const next = await fetchDonation(charge.id)
        if (get().charge?.id !== charge.id) return
        if (next.status === 'approved') paid(next.position)
        else if (next.status === 'expired') set({ ...FLOW, error: EXPIRED_MESSAGE })
      } catch {
        // Tenta de novo no próximo ciclo.
      }
    },

    handleWsEvent: (e) => {
      if (e.type === APOIO_UPDATE) {
        const top = (e.payload as { top: ApoioRankEntry[] }).top ?? []
        set((s) => ({ view: s.view && { ...s.view, top } }))
      } else if (e.type === APOIO_PAID) {
        const p = e.payload as { id: string; position: number }
        if (get().step === 'pix' && get().charge?.id === p.id) paid(p.position)
      }
    },

    reset: () => set(INITIAL)
  }
})
