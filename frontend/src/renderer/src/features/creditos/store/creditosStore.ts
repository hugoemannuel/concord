import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import type { WsEvent } from '../../../shared/api/ws'
import { IS_WEB } from '../../../shared/lib/config'
import {
  CREDITS_BALANCE,
  CREDITS_TOPUP,
  createTopUp,
  ENTRIES_PAGE,
  fetchCoins,
  fetchCredits,
  fetchEntries,
  fetchTopUp,
  type Coin,
  type CreditsBlocked,
  type CreditsProvider,
  type CreditsView,
  type TopUp,
  type TopUpReason,
  type TopUpStatus
} from '../api/creditos'
import { blockedMessage, errorMessage, EXPIRED_MESSAGE, PARTIAL_MESSAGE } from '../lib/creditos'
import { prepareCheckout } from '../lib/openCheckout'
import type { PickedFriend } from '../lib/transferir'

export type RecargaStep = 'method' | 'amount' | 'coin' | 'waiting' | 'paid'

interface CreditosState {
  /** null: ainda não carregou (ou sem rede na primeira vez). */
  view: CreditsView | null
  /** O extrato já chegou ao fim (a última página veio menor que 20). */
  entriesDone: boolean
  open: boolean
  step: RecargaStep
  method: CreditsProvider
  amountCents: number
  /** Moedas da cripto; null enquanto não chegaram. */
  coins: Coin[] | null
  topUp: TopUp | null
  busy: boolean
  error: string | null
  /** "Para um amigo": a recarga é presente para giftTo. */
  gift: boolean
  giftTo: PickedFriend | null
  load: () => Promise<void>
  show: () => void
  /** "Dar de presente": abre já em "Para um amigo". */
  showGift: () => void
  hide: () => void
  /** "Para mim" (false) ou "Para um amigo" (true); trocar esquece o amigo. */
  chooseGift: (gift: boolean) => void
  pickGift: (friend: PickedFriend | null) => void
  /** "Voltar": de novo o primeiro passo, mantendo para quem é. */
  back: () => void
  chooseMethod: (method: CreditsProvider) => void
  /** Stripe: já abre o pagamento (no mesmo clique). Cripto: vai escolher a moeda. */
  chooseAmount: (cents: number) => void
  start: (coin?: string) => Promise<void>
  /** Abre de novo a página da recarga (no clique, então não é bloqueado). */
  reopen: () => void
  /** Confere a recarga aberta (rede de segurança se o aviso do WS se perder). */
  poll: () => Promise<void>
  loadMore: () => Promise<void>
  handleWsEvent: (e: WsEvent) => void
  reset: () => void
}

const FLOW = {
  step: 'method' as RecargaStep,
  method: 'stripe' as CreditsProvider,
  amountCents: 0,
  coins: null,
  topUp: null,
  busy: false,
  error: null
}
const FOR_ME = { gift: false, giftTo: null }
const INITIAL = { view: null, entriesDone: true, open: false, ...FLOW, ...FOR_ME }

const PAID: TopUpStatus[] = ['paid', 'refunded', 'disputed']

/** Primeiro passo: com um provedor só, pula a escolha do método. */
function firstStep(view: CreditsView | null): Pick<CreditosState, 'step' | 'method'> {
  const both = Boolean(view?.providers.stripe && view.providers.crypto)
  if (both) return { step: 'method', method: 'stripe' }
  return {
    step: 'amount',
    method: view?.providers.crypto && !view.providers.stripe ? 'nowpayments' : 'stripe'
  }
}

/** Texto de quando a recarga acabou sem pagar; null se ainda não acabou. */
function endedMessage(t: TopUp): string | null {
  if (t.status === 'failed' && t.reason === 'partial') return PARTIAL_MESSAGE
  if (t.status === 'expired' || t.status === 'failed') return EXPIRED_MESSAGE
  return null
}

function failureMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return errorMessage()
  const blocked = blockedMessage((err.body.blocked as CreditsBlocked | undefined) ?? '')
  return err.code === 'not_eligible' && blocked ? blocked : errorMessage(err.code)
}

export const useCreditosStore = create<CreditosState>()((set, get) => {
  /** Novo estado da recarga aberta (vindo da consulta ou do WS). */
  const apply = (t: TopUp): void => {
    if (PAID.includes(t.status)) {
      set({ step: 'paid', topUp: t })
      void get().load()
      return
    }
    const ended = endedMessage(t)
    if (ended) set({ ...FLOW, ...firstStep(get().view), error: ended })
  }

  const waitingFor = (id: string): TopUp | null => {
    const { step, topUp } = get()
    return step === 'waiting' && topUp?.id === id ? topUp : null
  }

  const refreshEntries = async (): Promise<void> => {
    try {
      const entries = await fetchEntries(0)
      set((s) => ({
        view: s.view && { ...s.view, entries },
        entriesDone: entries.length < ENTRIES_PAGE
      }))
    } catch {
      // Fica com o que tinha.
    }
  }

  const loadCoins = async (): Promise<void> => {
    try {
      set({ coins: await fetchCoins() })
    } catch (err) {
      set({ coins: [], error: failureMessage(err) })
    }
  }

  return {
    ...INITIAL,

    load: async () => {
      try {
        const view = await fetchCredits()
        set({ view, entriesDone: view.entries.length < ENTRIES_PAGE })
      } catch {
        // Sem rede: fica com o que tinha.
      }
    },

    show: () => set({ open: true, ...FLOW, ...FOR_ME, ...firstStep(get().view) }),
    showGift: () =>
      set({ open: true, ...FLOW, ...firstStep(get().view), gift: true, giftTo: null }),
    hide: () => set({ open: false, ...FLOW, ...FOR_ME }),

    chooseGift: (gift) => set({ gift, giftTo: null, error: null }),
    pickGift: (giftTo) => set({ giftTo, error: null }),
    back: () => set({ ...FLOW, ...firstStep(get().view) }),

    chooseMethod: (method) => set({ method, step: 'amount', error: null }),

    chooseAmount: (cents) => {
      // Antes de abrir o pagamento: presente sem amigo não segue.
      if (get().gift && !get().giftTo) return set({ error: 'Escolha um amigo.' })
      set({ amountCents: cents, error: null })
      if (get().method === 'nowpayments') {
        set({ step: 'coin', coins: null })
        void loadCoins()
      } else void get().start()
    },

    start: async (coin) => {
      const { method, amountCents, giftTo } = get()
      if (method === 'nowpayments' && !coin) return
      // Antes de qualquer await: a aba nasce dentro do clique (pop-up na web).
      const checkout = method === 'stripe' ? prepareCheckout(IS_WEB) : null
      set({ busy: true, error: null })
      try {
        const topUp = await createTopUp({
          amount_cents: amountCents,
          provider: method,
          ...(coin ? { coin } : {}),
          ...(giftTo ? { gift_to: giftTo.id } : {})
        })
        set({ topUp, step: 'waiting', busy: false })
        checkout?.(topUp.url)
      } catch (err) {
        checkout?.cancel()
        set({ busy: false, error: failureMessage(err) })
      }
    },

    reopen: () => {
      const url = get().topUp?.url
      if (url) window.open(url, '_blank')
    },

    poll: async () => {
      const topUp = get().topUp
      if (!topUp || get().step !== 'waiting') return
      try {
        const next = await fetchTopUp(topUp.id)
        if (waitingFor(next.id)) apply(next)
      } catch {
        // Tenta de novo no próximo ciclo.
      }
    },

    loadMore: async () => {
      const entries = get().view?.entries ?? []
      const last = entries[entries.length - 1]
      if (!last || get().entriesDone) return
      try {
        const more = await fetchEntries(last.id)
        set((s) => ({
          view: s.view && { ...s.view, entries: [...s.view.entries, ...more] },
          entriesDone: more.length < ENTRIES_PAGE
        }))
      } catch {
        // O botão continua lá para tentar de novo.
      }
    },

    handleWsEvent: (e) => {
      if (e.type === CREDITS_TOPUP) {
        const p = e.payload as { id: string; status: TopUpStatus; reason?: TopUpReason }
        const topUp = waitingFor(p.id)
        if (topUp) apply({ ...topUp, status: p.status, reason: p.reason ?? '' })
      } else if (e.type === CREDITS_BALANCE) {
        const p = e.payload as { balance_cents: number }
        if (!get().view) return void get().load()
        set((s) => ({ view: s.view && { ...s.view, balance_cents: p.balance_cents } }))
        void refreshEntries()
      }
    },

    reset: () => set(INITIAL)
  }
})
