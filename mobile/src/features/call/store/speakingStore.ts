import { create } from 'zustand'
import { heardSpeakers } from '../lib/voiceState'

/**
 * Quem está falando agora (vem da mídia, muda várias vezes por segundo: fica fora das outras stores).
 * `speaking` é o que a tela mostra: ensurdecido, ninguém (só com o microfone mutado, todo mundo que fala).
 */
interface SpeakingState {
  speaking: string[]
  /** Quem a mídia diz que está falando, antes do ensurdecer. */
  fromMedia: string[]
  listening: boolean
  set: (speaking: string[]) => void
  setListening: (listening: boolean) => void
  reset: () => void
}

export const useSpeakingStore = create<SpeakingState>()((set) => ({
  speaking: [],
  fromMedia: [],
  listening: true,
  set: (fromMedia) => set((s) => ({ fromMedia, speaking: heardSpeakers(fromMedia, s.listening) })),
  setListening: (listening) => set((s) => ({ listening, speaking: heardSpeakers(s.fromMedia, listening) })),
  reset: () => set({ speaking: [], fromMedia: [], listening: true })
}))
