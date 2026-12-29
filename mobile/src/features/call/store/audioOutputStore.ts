import { create } from 'zustand'
import type { AudioOutput } from '../lib/audioOutput'

/** Saídas de som da chamada: as ligadas agora e a que eu escolhi (null = a que o aparelho escolhe). Vale até a chamada acabar. */
interface AudioOutputState {
  available: AudioOutput[]
  chosen: AudioOutput | null
  setAvailable: (available: AudioOutput[]) => void
  choose: (output: AudioOutput) => void
  reset: () => void
}

export const useAudioOutputStore = create<AudioOutputState>()((set) => ({
  available: [],
  chosen: null,
  // A escolhida foi desligada (tirei o fone): volta a valer a escolha do aparelho.
  setAvailable: (available) => set((s) => ({ available, chosen: s.chosen && available.includes(s.chosen) ? s.chosen : null })),
  choose: (chosen) => set({ chosen }),
  reset: () => set({ available: [], chosen: null })
}))
