import { create } from 'zustand'
import { readNatalPrefs, writeNatalPrefs } from '../lib/natalSeason'

/**
 * Opções do tema de Natal neste aparelho (Configurações → Aparência): a neve
 * caindo, os sons natalinos e as animações que passam de vez em quando. Ligar ou desligar a camada da temporada é com o
 * settings/store/themeStore.
 */
interface NatalPrefsState {
  snow: boolean
  sounds: boolean
  fun: boolean
  setSnow: (snow: boolean) => void
  setSounds: (sounds: boolean) => void
  setFun: (fun: boolean) => void
}

export const useNatalPrefsStore = create<NatalPrefsState>()((set) => {
  const { snow, sounds, fun } = readNatalPrefs()
  return {
    snow,
    sounds,
    fun,
    setSnow: (next) => set({ snow: writeNatalPrefs({ snow: next }).snow }),
    setSounds: (next) => set({ sounds: writeNatalPrefs({ sounds: next }).sounds }),
    setFun: (next) => set({ fun: writeNatalPrefs({ fun: next }).fun })
  }
})
