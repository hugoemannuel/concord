import { create } from 'zustand'
import { loadJson, saveJson } from '../../../shared/lib/savedJson'
import { DEFAULT_SCREEN_QUALITY, screenQualityFrom, type ScreenQuality } from '../lib/screenQuality'

const KEY = 'salinha-screen-quality'

/** A qualidade da minha transmissão, salva neste aparelho. */
interface ScreenQualityState {
  quality: ScreenQuality
  hydrate: () => Promise<void>
  choose: (change: Partial<ScreenQuality>) => void
}

export const useScreenQualityStore = create<ScreenQualityState>()((set, get) => ({
  quality: DEFAULT_SCREEN_QUALITY,
  hydrate: async () => set({ quality: screenQualityFrom(await loadJson(KEY)) }),
  choose: (change) => {
    const quality = { ...get().quality, ...change }
    set({ quality })
    void saveJson(KEY, quality)
  }
}))
