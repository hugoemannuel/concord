import { create } from 'zustand'
import { loadJson, saveJson } from '../../../shared/lib/savedJson'
import { normalizePushToTalk, PUSH_TO_TALK_DEFAULTS, type PushToTalkPrefs } from '../lib/pushToTalk'

// Configurações > Voz e áudio: como o microfone abre na chamada, salvo só neste aparelho.
const KEY = 'salinha-push-to-talk'

interface PushToTalkState extends PushToTalkPrefs {
  hydrate: () => Promise<void>
  set: (change: Partial<PushToTalkPrefs>) => void
}

export const usePushToTalkStore = create<PushToTalkState>()((set, get) => ({
  ...PUSH_TO_TALK_DEFAULTS,
  hydrate: async () => set(normalizePushToTalk(await loadJson(KEY))),
  set: (change) => {
    set(change)
    const { mode, releaseMs } = get()
    void saveJson(KEY, { mode, releaseMs })
  }
}))
