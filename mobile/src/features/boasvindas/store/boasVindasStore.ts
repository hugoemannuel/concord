// Cópia do desktop (frontend/src/renderer/src/features/boasvindas/store/boasVindasStore.ts), com o reset de sair da conta.
import { create } from 'zustand'
import { getWelcome, type WelcomeView } from '../api/boasVindas'
import type { WelcomeMode } from '../lib/steps'

interface BoasVindasState {
  /** serverId → o que eu vejo das boas-vindas de lá (o que o servidor mandou por último). */
  byServer: Record<string, WelcomeView>
  /** A tela aberta. */
  open: { serverId: string; mode: WelcomeMode } | null
  /** Servidores em que fechei a tela sem terminar: não abre sozinha de novo até reabrir o app. */
  dismissed: Record<string, boolean>
  /** Lê do servidor e, se falta alguma coisa, abre a tela. */
  load: (serverId: string) => Promise<void>
  put: (serverId: string, view: WelcomeView) => void
  openEntry: (serverId: string) => void
  openReview: (serverId: string) => void
  close: () => void
  /** O dono mudou as boas-vindas: relê o que já estava na tela. */
  configChanged: (serverId: string) => Promise<void>
  /** Saiu da conta. */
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

export const useBoasVindasStore = create<BoasVindasState>((set, get) => ({
  byServer: {},
  open: null,
  dismissed: {},

  load: async (serverId) => {
    const read = nextRead(serverId)
    const view = await getWelcome(serverId)
    if (latest.get(serverId) !== read) return
    set((s) => ({ byServer: { ...s.byServer, [serverId]: view } }))
    if (view.show && !get().dismissed[serverId] && !get().open) get().openEntry(serverId)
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

  configChanged: async (serverId) => {
    if (!get().byServer[serverId]) return
    set((s) => ({ dismissed: { ...s.dismissed, [serverId]: false } }))
    await get().load(serverId)
  },

  reset: () => {
    latest.clear()
    set({ byServer: {}, open: null, dismissed: {} })
  }
}))

/** Ainda não aceitei as regras deste servidor (só leio). */
export function rulesPendingIn(serverId: string | undefined): boolean {
  return !!serverId && !!useBoasVindasStore.getState().byServer[serverId]?.rules_pending
}

/** O mesmo, como hook. */
export function useRulesPending(serverId: string | undefined): boolean {
  return useBoasVindasStore((s) => !!serverId && !!s.byServer[serverId]?.rules_pending)
}
