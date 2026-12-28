import { create } from 'zustand'
import { loadJson, saveJson } from '../../../shared/lib/savedJson'

// "Volume de saída": o volume geral da chamada, por cima do de cada pessoa. Salvo só neste aparelho.
const KEY = 'salinha-output-volume'

/** Teto do volume de saída: 150%, como no desktop. */
export const OUTPUT_VOLUME_MAX = 1.5

interface OutputVolumeState {
  /** 0 a 1,5 (1 = 100%). */
  volume: number
  hydrate: () => Promise<void>
  setVolume: (volume: number) => void
}

const valid = (raw: unknown): number => (typeof raw === 'number' && Number.isFinite(raw) ? Math.min(OUTPUT_VOLUME_MAX, Math.max(0, raw)) : 1)

export const useOutputVolumeStore = create<OutputVolumeState>()((set) => ({
  volume: 1,
  hydrate: async () => set({ volume: valid(await loadJson(KEY)) }),
  setVolume: (raw) => {
    const volume = valid(raw)
    set({ volume })
    void saveJson(KEY, volume)
  }
}))
