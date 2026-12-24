import { create } from 'zustand'

/** 'all' = escolher o servidor no formulário (Home, novidade). */
export type PublishTarget = string | 'all'

/** O "Publicar partida" aberto pelo menu do servidor, pela Home ou pela novidade. */
interface PublishMatchState {
  target: PublishTarget | null
  /** Sem servidor: a pessoa escolhe entre os dela. */
  open: (serverId?: string) => void
  close: () => void
}

export const usePublishMatchStore = create<PublishMatchState>((set) => ({
  target: null,
  open: (serverId) => set({ target: serverId ?? 'all' }),
  close: () => set({ target: null })
}))
