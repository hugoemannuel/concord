import { create } from 'zustand'
import { readNatalPrefs, writeNatalPrefs } from '../lib/natalSeason'

/**
 * Opções do tema de Natal neste aparelho (Configurações → Aparência): a neve
 * caindo e os sons natalinos. Ligar ou desligar a camada da temporada é com o
 * settings/store/themeStore.
 */
interface NatalPrefsState {
  snow: boolean
  sounds: boolean
  setSnow: (snow: boolean) => void
  setSounds: (sounds: boolean) => void
}

export const useNatalPrefsStore = create<NatalPrefsState>()((set) => {
  const { snow, sounds } = readNatalPrefs()
  return {
    snow,
    sounds,
    setSnow: (next) => set({ snow: writeNatalPrefs({ snow: next }).snow }),
    setSounds: (next) => set({ sounds: writeNatalPrefs({ sounds: next }).sounds })
  }
})
