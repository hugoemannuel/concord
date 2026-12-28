// Cópia do desktop (frontend/src/renderer/src/features/palpites/store/palpitesStore.ts): mantenha os dois iguais.
import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import type { WsEvent } from '../../../shared/api/ws'
import {
  acceptCancel,
  cancelPalpite,
  fetchPalpites,
  fetchPoints,
  lockPalpite,
  openPalpite,
  PALPITE_UPDATE,
  refuseCancel,
  resolvePalpite,
  setPalpiteExcess,
  stakePalpite,
  type OpenInput,
  type Palpite,
  type PalpiteBlocked,
  type PalpiteExcess,
  type PalpiteList,
  type PalpiteOption,
  type PointsView
} from '../api/palpites'
import {
  blockedMessage,
  errorMessage,
  isActive,
  mergePalpite,
  reconcileList
} from '../lib/palpites'
import { pointsAfterEvent } from '../lib/saldo'

/** O que a lista diz da call além dos palpites. */
export type CallMeta = Omit<PalpiteList, 'palpites' | 'enabled'>

interface PalpitesState {
  /** Palpites de cada call (ativos e encerrados há pouco), pelo id da call. */
  byCall: Record<string, Palpite[]>
  /** Quem tem o modo LoL e se eu modero, pelo id da call (da última lista). */
  metaByCall: Record<string, CallMeta>
  /**
   * A pessoa vê os palpites (prévia do time): aprendido pelo loadPoints
   * depois do login e na volta do WS. false até lá: nada dos palpites aparece.
   */
  enabled: boolean
  /** Saldo e limites; null até a primeira leitura. */
  points: PointsView | null
  /** Live (id de quem transmite) com o painel aberto; null = recolhido. */
  panelFor: string | null
  busy: boolean
  error: string | null
  load: (callId: string) => Promise<void>
  loadPoints: () => Promise<void>
  showPanel: (callId: string, sharerId: string) => void
  togglePanel: (callId: string, sharerId: string) => void
  hidePanel: () => void
  open: (callId: string, input: OpenInput) => Promise<boolean>
  stake: (palpiteId: string, option: PalpiteOption, points: number) => Promise<boolean>
  /** Troca a escolha do excesso (aberto). */
  setExcess: (palpiteId: string, excess: PalpiteExcess) => Promise<boolean>
  lock: (palpiteId: string) => Promise<boolean>
  resolve: (palpiteId: string, winner: PalpiteOption) => Promise<boolean>
  cancel: (palpiteId: string) => Promise<boolean>
  /** Quem foi perguntado aceita ou recusa o pedido de cancelamento. */
  acceptCancel: (palpiteId: string) => Promise<boolean>
  refuseCancel: (palpiteId: string) => Promise<boolean>
  clearError: () => void
  handleWsEvent: (e: WsEvent) => void
  /** A call acabou (ou saí dela): esquece os palpites dela. */
  forgetCall: (callId: string) => void
  reset: () => void
}

const INITIAL = {
  byCall: {} as Record<string, Palpite[]>,
  metaByCall: {} as Record<string, CallMeta>,
  enabled: false,
  points: null,
  panelFor: null,
  busy: false,
  error: null
}

function failureMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return errorMessage()
  const blocked = blockedMessage((err.body.blocked as PalpiteBlocked | undefined) ?? '')
  return err.code === 'not_eligible' && blocked ? blocked : errorMessage(err.code)
}

export const usePalpitesStore = create<PalpitesState>()((set, get) => {
  const put = (p: Palpite): Palpite => {
    set((s) => ({
      byCall: { ...s.byCall, [p.call_id]: mergePalpite(s.byCall[p.call_id] ?? [], p) }
    }))
    return get().byCall[p.call_id].find((x) => x.id === p.id) ?? p
  }

  /** Roda uma ação do palpite: uma por vez, guarda a resposta, erro vira texto. */
  const act = async (call: () => Promise<Palpite>, after?: () => void): Promise<boolean> => {
    if (get().busy) return false
    set({ busy: true, error: null })
    try {
      put(await call())
      set({ busy: false })
      after?.()
      return true
    } catch (err) {
      set({ busy: false, error: failureMessage(err) })
      return false
    }
  }

  const refreshPoints = (): void => void get().loadPoints()

  const known = (p: Palpite): Palpite | undefined =>
    get().byCall[p.call_id]?.find((x) => x.id === p.id)

  const onUpdate = (raw: Palpite): void => {
    const before = known(raw)
    const p = put({ ...raw, my: raw.my ?? null })
    // O evento da sala não traz o prêmio, o excesso que voltou na trava nem
    // se o pedido de cancelamento novo pergunta à pessoa: quem palpitou
    // busca de novo.
    const justLocked = p.status === 'locked' && before?.status === 'open'
    const newRequest = Boolean(p.cancel_request && !p.cancel_request.mine)
    if ((justLocked || newRequest || !isActive(p)) && p.my) {
      void get().load(p.call_id)
      refreshPoints()
    }
  }

  return {
    ...INITIAL,

    load: async (callId) => {
      try {
        const { palpites, enabled, ...meta } = await fetchPalpites(callId)
        if (!enabled) return
        set((s) => ({
          byCall: {
            ...s.byCall,
            [callId]: reconcileList(s.byCall[callId] ?? [], palpites, Date.now())
          },
          metaByCall: { ...s.metaByCall, [callId]: meta }
        }))
      } catch {
        // Sem rede: fica com o que tinha.
      }
    },

    loadPoints: async () => {
      try {
        const points = await fetchPoints()
        set({ points, enabled: points.enabled === true })
      } catch {
        // Sem rede: fica com o que tinha.
      }
    },

    showPanel: (callId, sharerId) => {
      set({ panelFor: sharerId, error: null })
      // Ao abrir, tudo fresco (e os pontos iniciais saem na primeira vez).
      void get().load(callId)
      refreshPoints()
    },

    togglePanel: (callId, sharerId) => {
      if (get().panelFor === sharerId) get().hidePanel()
      else get().showPanel(callId, sharerId)
    },

    hidePanel: () => set({ panelFor: null, error: null }),

    open: (callId, input) => act(() => openPalpite(callId, input)),
    stake: (id, option, points) => act(() => stakePalpite(id, option, points), refreshPoints),
    setExcess: (id, excess) => act(() => setPalpiteExcess(id, excess)),
    lock: (id) => act(() => lockPalpite(id)),
    resolve: (id, winner) => act(() => resolvePalpite(id, winner), refreshPoints),
    cancel: (id) => act(() => cancelPalpite(id), refreshPoints),
    acceptCancel: (id) => act(() => acceptCancel(id), refreshPoints),
    refuseCancel: (id) => act(() => refuseCancel(id)),

    clearError: () => set({ error: null }),

    handleWsEvent: (e) => {
      // Fora da prévia do time, nenhum aviso desenha nada.
      if (!get().enabled) return
      if (e.type === PALPITE_UPDATE) {
        const p = (e.payload as { palpite?: Palpite }).palpite
        if (p) onUpdate(p)
        return
      }
      // palpite:pontos e creditos:saldo: o mesmo saldo (os pontos comprados).
      const current = get().points
      const next = current && pointsAfterEvent(current, e)
      if (next) set({ points: next })
    },

    forgetCall: (callId) =>
      set((s) => {
        const rest = { ...s.byCall }
        const meta = { ...s.metaByCall }
        delete rest[callId]
        delete meta[callId]
        return { byCall: rest, metaByCall: meta, panelFor: null }
      }),

    reset: () => set(INITIAL)
  }
})
