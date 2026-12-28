import { create } from 'zustand'
import { getWelcome, type WelcomeView } from '../api/boasVindas'
import type { WelcomeMode } from '../lib/steps'

interface BoasVindasState {
  /** serverId → o que eu vejo das boas-vindas de lá (o que o servidor mandou por último). */
  byServer: Record<string, WelcomeView>
  /** O último servidor que abri: a tela só abre sozinha para ele. */
  visited: string | null
  /** A tela aberta. */
  open: { serverId: string; mode: WelcomeMode } | null
  /** Servidores em que fechei a tela sem terminar: não abre sozinha de novo até reabrir o app. */
  dismissed: Record<string, boolean>
  /** Abri o servidor: lê e, se falta alguma coisa, abre a tela. */
  load: (serverId: string) => Promise<void>
  /** Só relê, sem abrir nada. */
  refresh: (serverId: string) => Promise<void>
  put: (serverId: string, view: WelcomeView) => void
  openEntry: (serverId: string) => void
  openReview: (serverId: string) => void
  close: () => void
  /** Saí da tela do servidor com elas abertas: param de contar como "na tela" e voltam quando eu voltar. */
  release: (serverId: string) => void
  /** O dono mudou as boas-vindas: relê o que já estava na tela. */
  configChanged: (serverId: string) => Promise<void>
  /** Saí do servidor: se voltar, começo de novo. */
  forget: (serverId: string) => void
  /** Saí da conta. */
  reset: () => void
}

/** A última leitura de cada servidor: uma resposta atrasada não apaga a mais nova. */
const latest = new Map<string, number>()
let reads = 0

const nextRead = (serverId: string): number => {
  reads += 1
  latest.set(serverId, reads)
  return reads
}

const EMPTY = { byServer: {}, visited: null, open: null, dismissed: {} }

const without = <T,>(map: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(map).filter(([k]) => k !== key))

export const useBoasVindasStore = create<BoasVindasState>((set, get) => {
  const openIfNeeded = (serverId: string): void => {
    const { byServer, visited, dismissed, open } = get()
    if (visited !== serverId || dismissed[serverId] || open?.serverId === serverId) return
    if (byServer[serverId]?.show) get().openEntry(serverId)
  }
  return {
    ...EMPTY,

    load: async (serverId) => {
      set({ visited: serverId })
      await get().refresh(serverId)
      openIfNeeded(serverId)
    },

    refresh: async (serverId) => {
      const read = nextRead(serverId)
      const view = await getWelcome(serverId)
      if (latest.get(serverId) === read) set((s) => ({ byServer: { ...s.byServer, [serverId]: view } }))
    },

    put: (serverId, view) => {
      nextRead(serverId)
      set((s) => ({ byServer: { ...s.byServer, [serverId]: view } }))
    },

    openEntry: (serverId) => set({ open: { serverId, mode: 'entry' } }),
    openReview: (serverId) =>
      // Ainda falta alguma coisa: o caminho é o de quem está entrando.
      set((s) => ({ open: { serverId, mode: s.byServer[serverId]?.show ? 'entry' : 'review' } })),

    close: () =>
      set((s) => (s.open ? { open: null, dismissed: { ...s.dismissed, [s.open.serverId]: true } } : {})),

    release: (serverId) => set((s) => (s.open?.serverId === serverId ? { open: null } : {})),

    configChanged: async (serverId) => {
      if (!get().byServer[serverId]) return
      set((s) => ({ dismissed: without(s.dismissed, serverId) }))
      await get().refresh(serverId)
      openIfNeeded(serverId)
    },

    forget: (serverId) => {
      latest.delete(serverId)
      set((s) => ({
        byServer: without(s.byServer, serverId),
        dismissed: without(s.dismissed, serverId),
        open: s.open?.serverId === serverId ? null : s.open
      }))
    },

    reset: () => {
      latest.clear()
      set(EMPTY)
    }
  }
})

/** Ainda não aceitei as regras deste servidor (só leio). */
export function rulesPendingIn(serverId: string | undefined): boolean {
  return !!serverId && !!useBoasVindasStore.getState().byServer[serverId]?.rules_pending
}

/** O mesmo, como hook. */
export function useRulesPending(serverId: string | undefined): boolean {
  return useBoasVindasStore((s) => !!serverId && !!s.byServer[serverId]?.rules_pending)
}
