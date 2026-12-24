import { create } from 'zustand'
import { getMatch, listMatches, type MatchTab, type MatchView } from '../api/salinhas'

/** As listas do painel (por aba) e as partidas abertas em detalhe. */
interface SalinhasState {
  lists: Partial<Record<MatchTab, MatchView[]>>
  byId: Record<string, MatchView>
  /** O id que deu 404/410 ao abrir o detalhe. */
  missing: Record<string, true>
  load: (tab: MatchTab) => Promise<void>
  loadOne: (id: string) => Promise<void>
  /** Guarda a partida que uma ação devolveu (lista e detalhe). */
  put: (view: MatchView) => void
  /** salinhas:changed: relê as abas já abertas e o detalhe, se aberto. */
  changed: (id: string) => void
  /** Saiu da conta: as partidas são de quem entrou. */
  reset: () => void
}

const EMPTY: Pick<SalinhasState, 'lists' | 'byId' | 'missing'> = { lists: {}, byId: {}, missing: {} }

export const useSalinhasStore = create<SalinhasState>((set, get) => ({
  ...EMPTY,
  reset: () => set(EMPTY),
  load: async (tab) => {
    const list = await listMatches(tab)
    set((s) => ({ lists: { ...s.lists, [tab]: list } }))
  },
  loadOne: async (id) => {
    try {
      const view = await getMatch(id)
      get().put(view)
    } catch {
      set((s) => ({ missing: { ...s.missing, [id]: true } }))
    }
  },
  put: (view) =>
    set((s) => {
      const lists: SalinhasState['lists'] = {}
      for (const [tab, list] of Object.entries(s.lists) as [MatchTab, MatchView[]][]) {
        lists[tab] = list.map((m) => (m.id === view.id ? view : m))
      }
      return { lists, byId: { ...s.byId, [view.id]: view } }
    }),
  changed: (id) => {
    for (const tab of Object.keys(get().lists) as MatchTab[]) void get().load(tab).catch(() => {})
    if (id in get().byId) void get().loadOne(id)
  }
}))
