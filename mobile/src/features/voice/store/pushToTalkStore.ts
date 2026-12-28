import { create } from 'zustand'
import { readSavedJson, writeSavedJson } from '../../../shared/lib/savedJson'
import { normalizePushToTalk, type PushToTalkPrefs } from '../lib/pushToTalk'

// Configurações > Voz e áudio: como o microfone abre na chamada, salvo só neste aparelho.
const KEY = 'salinha-push-to-talk'

interface PushToTalkState extends PushToTalkPrefs {
  set: (change: Partial<PushToTalkPrefs>) => void
}

export const usePushToTalkStore = create<PushToTalkState>()((set, get) => ({
  ...normalizePushToTalk(readSavedJson(KEY)),
  set: (change) => {
    set(change)
    const { mode, releaseMs } = get()
    writeSavedJson(KEY, { mode, releaseMs })
  }
}))
