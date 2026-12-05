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
  /**
   * Presente comprado ("Enviar presente" → "Comprar créditos para…"): o
   * amigo que ganha e a mensagem. null = recarga para mim.
   */
  giftTo: PickedFriend | null
  giftMessage: string
  load: () => Promise<void>
  /** "Adicionar créditos": a janela da recarga, só para mim. */
  show: () => void
  hide: () => void
  /**
   * Compra o presente (o valor já escolhido na janela do presente): com os
   * dois provedores, vai à escolha do pagamento; só com Pix ou cartão, já
   * abre o pagamento (no mesmo clique); só com cripto, vai à moeda.
   */
  buyGift: (friend: PickedFriend, cents: number, message: string) => void
  /** "Voltar": de novo o primeiro passo (no presente, mantendo o valor). */
  back: () => void
  /** Recarga para mim: vai ao valor. Presente: segue para o pagamento. */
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
const FOR_ME = { giftTo: null, giftMessage: '' }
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

/** O que a recarga de presente leva a mais (a mensagem só se tiver). */
function giftFields(
  giftTo: PickedFriend | null,
  message: string
): { gift_to?: string; message?: string } {
  if (!giftTo) return {}
  return message ? { gift_to: giftTo.id, message } : { gift_to: giftTo.id }
}

function failureMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return errorMessage()
  const blocked = blockedMessage((err.body.blocked as CreditsBlocked | undefined) ?? '')
  return err.code === 'not_eligible' && blocked ? blocked : errorMessage(err.code)
}

/** O método quando a escolha é pulada: Pix ou cartão, senão cripto. */
const onlyMethod = (view: CreditsView | null): CreditsProvider =>
  view?.providers.stripe ? 'stripe' : 'nowpayments'

export const useCreditosStore = create<CreditosState>()((set, get) => {
  /**
   * De volta ao começo: na recarga para mim, o primeiro passo; no presente,
   * a escolha do pagamento com o mesmo valor (a moeda e a cobrança saem).
   */
  const restart = (error: string | null): void => {
    const { giftTo, amountCents, view } = get()
    if (!giftTo) return set({ ...FLOW, ...firstStep(view), error })
    set({ ...FLOW, step: 'method', method: onlyMethod(view), amountCents, error })
  }

  /** Novo estado da recarga aberta (vindo da consulta ou do WS). */
  const apply = (t: TopUp): void => {
    if (PAID.includes(t.status)) {
      set({ step: 'paid', topUp: t })
      void get().load()
      return
    }
    const ended = endedMessage(t)
    if (ended) restart(ended)
  }

  /** Valor já escolhido: Stripe abre o pagamento (no mesmo clique); cripto vai à moeda. */
  const pay = (): void => {
    if (get().method === 'nowpayments') {
      set({ step: 'coin', coins: null })
      void loadCoins()
    } else void get().start()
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
    hide: () => set({ open: false, ...FLOW, ...FOR_ME }),

    buyGift: (friend, cents, message) => {
      const view = get().view
      set({ ...FLOW, giftTo: friend, giftMessage: message, amountCents: cents })
      const both = Boolean(view?.providers.stripe && view.providers.crypto)
      if (both) return set({ step: 'method' })
      set({ method: onlyMethod(view) })
      pay()
    },

    back: () => restart(null),

    chooseMethod: (method) => {
      if (!get().giftTo) return set({ method, step: 'amount', error: null })
      set({ method, error: null })
      pay()
    },

    chooseAmount: (cents) => {
      set({ amountCents: cents, error: null })
      pay()
    },

    start: async (coin) => {
      const { method, amountCents, giftTo, giftMessage } = get()
      if (method === 'nowpayments' && !coin) return
      // Antes de qualquer await: a aba nasce dentro do clique (pop-up na web).
      const checkout = method === 'stripe' ? prepareCheckout(IS_WEB) : null
      set({ busy: true, error: null })
      try {
        const topUp = await createTopUp({
          amount_cents: amountCents,
          provider: method,
          ...(coin ? { coin } : {}),
          ...giftFields(giftTo, giftMessage)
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
