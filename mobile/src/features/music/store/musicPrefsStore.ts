import { create } from 'zustand'
import { readSavedJson, writeSavedJson } from '../../../shared/lib/savedJson'

const KEY = 'salinha-music'

interface MusicPrefs {
  /** Abaixar a música quando alguém fala. */
  ducking: boolean
  /** Mostrar o vídeo da música no painel. */
  video: boolean
}

interface MusicPrefsState extends MusicPrefs {
  set: (key: keyof MusicPrefs, value: boolean) => void
}

/** Os dois começam ligados, como no desktop. */
function savedPrefs(): MusicPrefs {
  const saved = readSavedJson(KEY) as Partial<MusicPrefs> | null
  return { ducking: saved?.ducking !== false, video: saved?.video !== false }
}

/** Como eu ouço e vejo o Maestro neste aparelho. */
export const useMusicPrefsStore = create<MusicPrefsState>()((set, get) => ({
  ...savedPrefs(),
  set: (key, value) => {
    set({ [key]: value })
    const { ducking, video } = get()
    writeSavedJson(KEY, { ducking, video })
  }
}))
