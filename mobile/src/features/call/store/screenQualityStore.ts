import { create } from 'zustand'
import { readSavedJson, writeSavedJson } from '../../../shared/lib/savedJson'
import { screenQualityFrom, type ScreenQuality } from '../lib/screenQuality'

const KEY = 'salinha-screen-quality'

/** A qualidade da minha transmissão, salva neste aparelho. */
interface ScreenQualityState {
  quality: ScreenQuality
  choose: (change: Partial<ScreenQuality>) => void
}

export const useScreenQualityStore = create<ScreenQualityState>()((set, get) => ({
  quality: screenQualityFrom(readSavedJson(KEY)),
  choose: (change) => {
    const quality = { ...get().quality, ...change }
    set({ quality })
    writeSavedJson(KEY, quality)
  }
}))
