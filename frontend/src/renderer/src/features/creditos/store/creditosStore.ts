import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import type { WsEvent } from '../../../shared/api/ws'
import { IS_WEB } from '../../../shared/lib/config'
import { PALPITE_POINTS } from '../../palpites/api/palpites'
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
  type CreditsView,
  type PayMethod,
  type TopUp,
  type TopUpReason,
  type TopUpStatus
} from '../api/creditos'
import { blockedMessage, errorMessage, EXPIRED_MESSAGE, PARTIAL_MESSAGE } from '../lib/creditos'
import { methodOptions, topUpMethod } from '../lib/metodos'
import { prepareCheckout } from '../lib/openCheckout'
import type { PickedFriend } from '../lib/presente'

export type RecargaStep = 'method' | 'amount' | 'coin' | 'waiting' | 'paid'

interface CreditosState {
  /** null: ainda não carregou (ou sem rede na primeira vez). */
  view: CreditsView | null
  /** O extrato já chegou ao fim (a última página veio menor que 20). */
  entriesDone: boolean
  open: boolean
  step: RecargaStep
  method: PayMethod
  amountCents: number
  /** Moedas da cripto; null enquanto não chegaram. */
  coins: Coin[] | null
  topUp: TopUp | null
  /** A espera foi reaberta pela lista de pendentes ("Voltar" fecha a janela). */
  resumed: boolean
  busy: boolean
  error: string | null
  /**
   * Presente comprado ("Enviar presente"): o amigo que ganha e a
   * mensagem. null = compra para mim.
   */
  giftTo: PickedFriend | null
  giftMessage: string
  load: () => Promise<void>
  /** "Comprar pontos": a janela da compra, só para mim. */
  show: () => void
  hide: () => void
  /**
   * Compra o presente (o valor já escolhido na janela do presente): com
   * mais de um meio, vai à escolha do pagamento; só com cripto, vai à moeda.
   */
  buyGift: (friend: PickedFriend, cents: number, message: string) => void
  /**
   * "Voltar": de novo o primeiro passo (no presente, mantendo o valor). Da
   * espera, a recarga segue pendente (a lista a mostra); reaberta pela
   * lista, fecha a janela.
   */
  back: () => void
  /** Recarga para mim: vai ao valor. Presente: segue para o pagamento. */
  chooseMethod: (method: PayMethod) => void
  /** Pix e cartão: já cria o pagamento (no mesmo clique). Cripto: vai escolher a moeda. */
  chooseAmount: (cents: number) => void
  /** "Continuar" na lista de pendentes: a espera daquela recarga, como estava. */
  resume: (t: TopUp) => void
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
  method: 'pix' as PayMethod,
  amountCents: 0,
  coins: null,
  topUp: null,
  resumed: false,
  busy: false,
  error: null
}
const FOR_ME = { giftTo: null, giftMessage: '' }
const INITIAL = { view: null, entriesDone: true, open: false, ...FLOW, ...FOR_ME }

const PAID: TopUpStatus[] = ['paid', 'refunded', 'disputed']

/** Os meios ligados (Pix e Cartão com o Stripe, Cripto com a NOWPayments). */
const optionsOf = (view: CreditsView | null): PayMethod[] =>
  view ? methodOptions(view.providers) : []

/** O meio quando a escolha é pulada (um meio só): o primeiro ligado. */
const onlyMethod = (view: CreditsView | null): PayMethod => optionsOf(view)[0] ?? 'pix'

/** Primeiro passo: com um meio só (só cripto), pula a escolha. */
function firstStep(view: CreditsView | null): Pick<CreditosState, 'step' | 'method'> {
  if (optionsOf(view).length > 1) return { step: 'method', method: 'pix' }
  return { step: 'amount', method: onlyMethod(view) }
}

/**
 * Texto de quando a recarga acabou sem pagar ("" = acabou sem aviso: a
 * pessoa cancelou); null se ainda não acabou.
 */
function endedMessage(t: TopUp): string | null {
  if (t.status === 'expired' && t.reason === 'canceled') return ''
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

/** O aviso de uma recarga (paga, vencida, cancelada). */
interface TopUpEvent {
  id: string
  status: TopUpStatus
  reason?: TopUpReason
  credited_cents?: number
}

/**
 * O saldo novo: creditos:saldo e palpite:pontos são o mesmo saldo (os
 * pontos dos palpites são os comprados). Servidor antigo manda o
 * palpite:pontos sem balance_cents (eram saldos separados): null.
 */
function balanceFrom(e: WsEvent): number | null {
  if (e.type !== CREDITS_BALANCE && e.type !== PALPITE_POINTS) return null
  const cents = (e.payload as { balance_cents?: unknown }).balance_cents
  return typeof cents === 'number' ? cents : null
}

function failureMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return errorMessage()
  const blocked = blockedMessage((err.body.blocked as CreditsBlocked | undefined) ?? '')
  return err.code === 'not_eligible' && blocked ? blocked : errorMessage(err.code)
}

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
    if (ended === null) return
    restart(ended || null)
    // Acabou sem pagar: sai da lista de pendentes.
    if (get().view?.pending.some((x) => x.id === t.id)) void get().load()
  }

  /** Valor já escolhido: Pix e cartão criam o pagamento (no mesmo clique); cripto vai à moeda. */
  const pay = (): void => {
    if (get().method === 'crypto') {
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

  const onTopUp = (p: TopUpEvent): void => {
    const topUp = waitingFor(p.id)
    if (topUp)
      apply({
        ...topUp,
        status: p.status,
        reason: p.reason ?? '',
        credited_cents: p.credited_cents
      })
    // Uma da lista de pendentes mudou (paga, vencida, cancelada noutro aparelho).
    else if (get().view?.pending.some((t) => t.id === p.id)) void get().load()
  }

  const onBalance = (cents: number): void => {
    if (!get().view) return void get().load()
    set((s) => ({ view: s.view && { ...s.view, balance_cents: cents } }))
    void refreshEntries()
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
    hide: () => {
      // Fechar na espera deixa a recarga pendente: a lista precisa mostrá-la.
      const waiting = get().step === 'waiting'
      set({ open: false, ...FLOW, ...FOR_ME })
      if (waiting) void get().load()
    },

    buyGift: (friend, cents, message) => {
      const view = get().view
      set({ ...FLOW, giftTo: friend, giftMessage: message, amountCents: cents })
      if (optionsOf(view).length > 1) return set({ step: 'method' })
      set({ method: onlyMethod(view) })
      pay()
    },

    back: () => {
      const { step, resumed } = get()
      if (step === 'waiting') void get().load()
      if (step === 'waiting' && resumed) return get().hide()
      restart(null)
    },

    resume: (t) => {
      const method = topUpMethod(t) ?? 'card'
      const giftTo = t.gift_to ? { id: t.gift_to, name: t.gift_to_name ?? '' } : null
      set({
        open: true,
        ...FLOW,
        ...FOR_ME,
        step: 'waiting',
        topUp: t,
        method,
        amountCents: t.amount_cents,
        giftTo,
        resumed: true
      })
      // A página do Stripe abre no próprio clique (não é bloqueada como pop-up).
      if (method === 'card' && t.url) window.open(t.url, '_blank')
      if (method === 'crypto') void loadCoins()
    },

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
      if (method === 'crypto' && !coin) return
      // Antes de qualquer await: a aba nasce dentro do clique (pop-up na web).
      // O Pix fica dentro do app: não abre aba.
      const checkout = method === 'card' ? prepareCheckout(IS_WEB) : null
      set({ busy: true, error: null })
      try {
        const topUp = await createTopUp({
          amount_cents: amountCents,
          method,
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
      if (e.type === CREDITS_TOPUP) return onTopUp(e.payload as TopUpEvent)
      const cents = balanceFrom(e)
      if (cents !== null) onBalance(cents)
    },

    reset: () => set(INITIAL)
  }
})
