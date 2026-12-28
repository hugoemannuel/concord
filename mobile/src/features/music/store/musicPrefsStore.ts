import { create } from 'zustand'
import { loadJson, saveJson } from '../../../shared/lib/savedJson'

const KEY = 'salinha-music'

interface MusicPrefs {
  /** Abaixar a música quando alguém fala. */
  ducking: boolean
  /** Mostrar o vídeo da música no painel. */
  video: boolean
}

interface MusicPrefsState extends MusicPrefs {
  hydrate: () => Promise<void>
  set: (key: keyof MusicPrefs, value: boolean) => void
}

/** Como eu ouço e vejo o Maestro neste aparelho; os dois começam ligados, como no desktop. */
export const useMusicPrefsStore = create<MusicPrefsState>()((set, get) => ({
  ducking: true,
  video: true,
  hydrate: async () => {
    const saved = (await loadJson(KEY)) as Partial<MusicPrefs> | null
    set({ ducking: saved?.ducking !== false, video: saved?.video !== false })
  },
  set: (key, value) => {
    set({ [key]: value })
    const { ducking, video } = get()
    void saveJson(KEY, { ducking, video })
  }
}))
