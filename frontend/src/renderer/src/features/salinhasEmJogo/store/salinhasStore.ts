import { create } from 'zustand'
import {
  getMatch,
  listMatches,
  listServerMatches,
  type MatchTab,
  type MatchView
} from '../api/salinhas'

/** As listas do painel (por aba) e as partidas abertas em detalhe. */
interface SalinhasState {
  lists: Partial<Record<MatchTab, MatchView[]>>
  serverLists: Record<string, MatchView[]>
  byId: Record<string, MatchView>
  /** O id que deu 404/410 ao abrir o detalhe. */
  missing: Record<string, true>
  load: (tab: MatchTab) => Promise<void>
  loadServer: (serverId: string) => Promise<void>
  loadOne: (id: string) => Promise<void>
  /** Guarda a partida que uma ação devolveu (lista e detalhe). */
  put: (view: MatchView) => void
  /** salinhas:changed: relê as abas já abertas e o detalhe, se aberto. */
  changed: (id: string) => void
}

function reloadLists(state: SalinhasState): void {
  for (const tab of Object.keys(state.lists) as MatchTab[]) void state.load(tab).catch(() => {})
  for (const serverId of Object.keys(state.serverLists))
    void state.loadServer(serverId).catch(() => {})
}

export const useSalinhasStore = create<SalinhasState>((set, get) => ({
  lists: {},
  serverLists: {},
  byId: {},
  missing: {},
  load: async (tab) => {
    const list = await listMatches(tab)
    set((s) => ({ lists: { ...s.lists, [tab]: list } }))
  },
  loadServer: async (serverId) => {
    const list = await listServerMatches(serverId)
    set((s) => ({ serverLists: { ...s.serverLists, [serverId]: list } }))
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
      const serverLists = Object.fromEntries(
        Object.entries(s.serverLists).map(([id, list]) => [
          id,
          list.map((m) => (m.id === view.id ? view : m))
        ])
      )
      return { lists, serverLists, byId: { ...s.byId, [view.id]: view } }
    }),
  changed: (id) => {
    const state = get()
    reloadLists(state)
    if (id in state.byId) void state.loadOne(id)
  }
}))
