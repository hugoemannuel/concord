import { create } from 'zustand'
import { fetchServerRanking, type ServerRanking } from '../api/serverRanking'

interface ServerRankingState {
  ranking: ServerRanking | null
  /** Só no primeiro carregamento: recarregar mostra o rank antigo até o novo chegar. */
  loading: boolean
  error: string | null
  fetch: () => Promise<void>
}

export const useServerRankingStore = create<ServerRankingState>()((set, get) => ({
  ranking: null,
  loading: false,
  error: null,
  fetch: async () => {
    if (get().ranking === null) set({ loading: true })
    try {
      set({ ranking: await fetchServerRanking(), error: null })
    } catch (err) {
      console.error('[serverRankingStore] fetch error:', err)
      set({ error: 'Não foi possível carregar o rank de servidores.' })
    } finally {
      set({ loading: false })
    }
  }
}))
