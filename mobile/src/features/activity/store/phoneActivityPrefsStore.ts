import { create } from 'zustand'
import { readSavedJson, writeSavedJson } from '../../../shared/lib/savedJson'
import { noteItem, PHONE_ACTIVITY_OFF, savedPhonePrefs, switchItem, type PhoneActivityPrefs, type PhoneItemKind } from '../lib/phoneActivityPrefs'

// Configurações → Atividade → Neste celular: as escolhas ficam só neste aparelho, uma ficha por conta. Numa ficha só,
// entrar com outra conta apagaria o "desligado" da primeira, e ela voltaria ligada.
const keyFor = (userId: string): string => `salinha-phone-activity.${userId}`

interface PhoneActivityPrefsState {
  /** De quem são as escolhas; null = ninguém entrou, tudo desligado. */
  owner: string | null
  prefs: PhoneActivityPrefs
  /** Quem está na conta agora (null = saiu). */
  use: (userId: string | null) => void
  set: (change: Partial<Omit<PhoneActivityPrefs, 'items' | 'told'>>) => void
  /** Respondeu ao convite, com qualquer botão ou dispensando. */
  answer: () => void
  noteItem: (kind: PhoneItemKind, name: string) => void
  switchItem: (kind: PhoneItemKind, name: string, on: boolean) => void
}

export const usePhoneActivityPrefsStore = create<PhoneActivityPrefsState>()((set, get) => {
  const change = (next: (prefs: PhoneActivityPrefs) => PhoneActivityPrefs): void => {
    const { owner, prefs } = get()
    if (!owner) return
    const changed = next(prefs)
    set({ prefs: changed })
    writeSavedJson(keyFor(owner), changed)
  }
  return {
    owner: null,
    prefs: PHONE_ACTIVITY_OFF,
    use: (owner) => {
      if (owner !== get().owner) set({ owner, prefs: owner ? savedPhonePrefs(readSavedJson(keyFor(owner))) : PHONE_ACTIVITY_OFF })
    },
    set: (patch) => change((prefs) => ({ ...prefs, ...patch })),
    answer: () => change((prefs) => ({ ...prefs, told: true })),
    noteItem: (kind, name) => change((prefs) => noteItem(prefs, kind, name, Date.now())),
    switchItem: (kind, name, on) => change((prefs) => switchItem(prefs, kind, name, on))
  }
})
