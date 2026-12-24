import { create } from 'zustand'
import { fetchFestas } from '../api/festas'
import type { Festa, FestaList } from '../lib/agenda'

/** A festa em cena; `countdown` são os segundos que faltavam para a virada. */
export interface Playing {
  festa: Festa
  countdown: number
}

interface FestasState extends FestaList {
  playing: Playing | null
  /** Lê as festas do servidor; sem resposta (servidor antigo, sem rede), fica como estava. */
  load: () => Promise<void>
  /** Não mostrar mais (vista aqui ou em outro aparelho). */
  markSeen: (id: string) => void
  play: (playing: Playing) => void
  stop: () => void
  reset: () => void
}

const EMPTY = { festas: [], offset: 0, playing: null }

export const useFestasStore = create<FestasState>()((set) => ({
  ...EMPTY,
  load: async () => {
    try {
      set(await fetchFestas())
    } catch {
      // Sem a lista não há festa; tenta de novo na próxima conexão.
    }
  },
  markSeen: (id) =>
    set((s) => ({ festas: s.festas.map((f) => (f.id === id ? { ...f, seen: true } : f)) })),
  play: (playing) => set({ playing }),
  stop: () => set({ playing: null }),
  reset: () => set(EMPTY)
}))
