import { create } from 'zustand'
import { readNatalPrefs, writeNatalPrefs } from '../../../shared/theme/natalSeason'

/** Opções do tema de Natal neste aparelho (Configurações, Aparência): a neve e o trenó com os presentes. Valem na hora. */
interface NatalPrefsState {
  snow: boolean
  fun: boolean
  setSnow: (snow: boolean) => void
  setFun: (fun: boolean) => void
}

export const useNatalPrefsStore = create<NatalPrefsState>()((set) => {
  const { snow, fun } = readNatalPrefs()
  return {
    snow,
    fun,
    setSnow: (next) => set({ snow: writeNatalPrefs({ snow: next }).snow }),
    setFun: (next) => set({ fun: writeNatalPrefs({ fun: next }).fun })
  }
})
