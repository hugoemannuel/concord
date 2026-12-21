import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  clampReleaseMs,
  normalizePushToTalk,
  PUSH_TO_TALK_DEFAULTS,
  type InputMode,
  type PushToTalkPrefs
} from '../lib/pushToTalk'

// Modo de entrada do microfone (Configurações → Voz), guardado neste aparelho:
// a tecla e o teclado mudam de um computador para o outro.

interface PushToTalkState extends PushToTalkPrefs {
  setMode: (mode: InputMode) => void
  setBinding: (binding: string) => void
  setReleaseMs: (releaseMs: number) => void
}

export const usePushToTalkStore = create<PushToTalkState>()(
  persist(
    (set) => ({
      ...PUSH_TO_TALK_DEFAULTS,
      setMode: (mode) => set({ mode }),
      setBinding: (binding) => set({ binding }),
      setReleaseMs: (releaseMs) => set({ releaseMs: clampReleaseMs(releaseMs) })
    }),
    {
      name: 'concord-push-to-talk',
      partialize: ({ mode, binding, releaseMs }) => ({ mode, binding, releaseMs }),
      merge: (saved, current) => ({ ...current, ...normalizePushToTalk(saved) })
    }
  )
)
