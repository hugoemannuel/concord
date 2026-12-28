// Porte do desktop (frontend/src/renderer/src/features/creditos/store/creditosStore.ts): a compra de pontos (o saldo fica no creditosStore).
import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import type { WsEvent } from '../../../shared/api/ws'
import {
  CREDITS_TOPUP,
  createTopUp,
  fetchCoins,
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
import { openCheckout } from '../lib/openCheckout'
import type { PickedFriend } from '../lib/presente'
import { useCreditosStore } from './creditosStore'

export type RecargaStep = 'method' | 'amount' | 'coin' | 'waiting' | 'paid'

export interface RecargaState {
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
  /** Presente comprado ("Enviar presente"): o amigo que ganha e a mensagem. null = compra para mim. */
  giftTo: PickedFriend | null
  giftMessage: string
  /** "Comprar pontos": a janela da compra, só para mim. */
  show: () => void
  hide: () => void
  /**
   * Compra o presente (o valor já escolhido na janela do presente): com mais de um meio, vai à escolha do
   * pagamento; só com cripto, vai à moeda.
   */
  buyGift: (friend: PickedFriend, cents: number, message: string) => void
  /**
   * "Voltar": de novo o primeiro passo (no presente, mantendo o valor). Da espera, a recarga segue pendente (a
   * lista a mostra); reaberta pela lista, fecha a janela.
   */
  back: () => void
  /** Recarga para mim: vai ao valor. Presente: segue para o pagamento. */
  chooseMethod: (method: PayMethod) => void
  /** Pix e cartão: já cria o pagamento. Cripto: vai escolher a moeda. */
  chooseAmount: (cents: number) => void
  /** "Continuar" na lista de pendentes: a espera daquela recarga, como estava. */
  resume: (t: TopUp) => void
  start: (coin?: string) => Promise<void>
  /** Abre de novo a página da recarga. */
  reopen: () => void
  /** Confere a recarga aberta (rede de segurança se o aviso do WS se perder). */
  poll: () => Promise<void>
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
const INITIAL = { open: false, ...FLOW, ...FOR_ME }

const PAID: TopUpStatus[] = ['paid', 'refunded', 'disputed']

const currentView = (): CreditsView | null => useCreditosStore.getState().view
const reload = (): void => void useCreditosStore.getState().load()

/** Os meios ligados (Pix e Cartão com o Stripe, Cripto com a NOWPayments). */
function options(): PayMethod[] {
  const view = currentView()
  return view ? methodOptions(view.providers) : []
}

/** O meio quando a escolha é pulada (um meio só): o primeiro ligado. */
const onlyMethod = (): PayMethod => options()[0] ?? 'pix'

/** Primeiro passo: com um meio só (só cripto), pula a escolha. */
function firstStep(): Pick<RecargaState, 'step' | 'method'> {
  if (options().length > 1) return { step: 'method', method: 'pix' }
  return { step: 'amount', method: onlyMethod() }
}

/**
 * Texto de quando a recarga acabou sem pagar ("" = acabou sem aviso: a pessoa cancelou); null se ainda não
 * acabou.
 */
function endedMessage(t: TopUp): string | null {
  if (t.status === 'expired' && t.reason === 'canceled') return ''
  if (t.status === 'failed' && t.reason === 'partial') return PARTIAL_MESSAGE
  if (t.status === 'expired' || t.status === 'failed') return EXPIRED_MESSAGE
  return null
}

/** O que a recarga de presente leva a mais (a mensagem só se tiver). */
function giftFields(giftTo: PickedFriend | null, message: string): { gift_to?: string; message?: string } {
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

const isPending = (id: string): boolean => currentView()?.pending.some((t) => t.id === id) ?? false

function failureMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return errorMessage()
  const blocked = blockedMessage((err.body.blocked as CreditsBlocked | undefined) ?? '')
  return err.code === 'not_eligible' && blocked ? blocked : errorMessage(err.code)
}

export const useRecargaStore = create<RecargaState>()((set, get) => {
  /**
   * De volta ao começo: na recarga para mim, o primeiro passo; no presente, a escolha do pagamento com o mesmo
   * valor (a moeda e a cobrança saem).
   */
  const restart = (error: string | null): void => {
    const { giftTo, amountCents } = get()
    if (!giftTo) return set({ ...FLOW, ...firstStep(), error })
    set({ ...FLOW, step: 'method', method: onlyMethod(), amountCents, error })
  }

  /** Novo estado da recarga aberta (vindo da consulta ou do WS). */
  const apply = (t: TopUp): void => {
    if (PAID.includes(t.status)) {
      set({ step: 'paid', topUp: t })
      reload()
      return
    }
    const ended = endedMessage(t)
    if (ended === null) return
    restart(ended || null)
    // Acabou sem pagar: sai da lista de pendentes.
    if (isPending(t.id)) reload()
  }

  const loadCoins = async (): Promise<void> => {
    try {
      set({ coins: await fetchCoins() })
    } catch (err) {
      set({ coins: [], error: failureMessage(err) })
    }
  }

  /** Valor já escolhido: Pix e cartão criam o pagamento; cripto vai à moeda. */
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

  return {
    ...INITIAL,

    show: () => set({ open: true, ...FLOW, ...FOR_ME, ...firstStep() }),
    hide: () => {
      // Fechar na espera deixa a recarga pendente: a lista precisa mostrá-la.
      const waiting = get().step === 'waiting'
      set(INITIAL)
      if (waiting) reload()
    },

    buyGift: (friend, cents, message) => {
      set({ ...FLOW, giftTo: friend, giftMessage: message, amountCents: cents })
      if (options().length > 1) return set({ step: 'method' })
      set({ method: onlyMethod() })
      pay()
    },

    back: () => {
      const { step, resumed } = get()
      if (step === 'waiting') reload()
      if (step === 'waiting' && resumed) return get().hide()
      restart(null)
    },

    resume: (t) => {
      const method = topUpMethod(t) ?? 'card'
      const giftTo = t.gift_to ? { id: t.gift_to, name: t.gift_to_name ?? '' } : null
      set({ ...INITIAL, open: true, step: 'waiting', topUp: t, method, amountCents: t.amount_cents, giftTo, resumed: true })
      if (method === 'card') openCheckout(t.url)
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
      const { method, amountCents, giftTo, giftMessage, busy } = get()
      if (busy || (method === 'crypto' && !coin)) return
      set({ busy: true, error: null })
      try {
        const topUp = await createTopUp({ amount_cents: amountCents, method, ...(coin ? { coin } : {}), ...giftFields(giftTo, giftMessage) })
        set({ topUp, step: 'waiting', busy: false })
        // O Pix fica dentro do app: não abre página.
        if (method === 'card') openCheckout(topUp.url)
      } catch (err) {
        set({ busy: false, error: failureMessage(err) })
      }
    },

    reopen: () => openCheckout(get().topUp?.url ?? ''),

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

    handleWsEvent: (e) => {
      if (e.type !== CREDITS_TOPUP) return
      const p = e.payload as TopUpEvent
      const topUp = waitingFor(p.id)
      if (topUp) apply({ ...topUp, status: p.status, reason: p.reason ?? '', credited_cents: p.credited_cents })
      // Uma da lista de pendentes mudou (paga, vencida, cancelada noutro aparelho).
      else if (isPending(p.id)) reload()
    },

    reset: () => set(INITIAL)
  }
})
