import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'
import { clampVolume, DEFAULT_USER_AUDIO, USER_VOLUME_MAX, type UserAudio } from '../lib/userVolume'

// Volume e "silenciar" de cada pessoa e da transmissão dela (streamAudioKey), só para mim, salvos neste aparelho.
const KEY = 'salinha-user-audio'
/** O Keystore é lento com texto grande: guarda só os ajustes mais recentes. */
const MAX_SAVED = 100

type Settings = Record<string, UserAudio>

interface UserAudioState {
  settings: Settings
  hydrate: () => Promise<void>
  get: (key: string) => UserAudio
  setVolume: (key: string, volume: number) => void
  toggleMuted: (key: string) => void
  reset: () => void
}

const isDefault = ({ volume, muted }: UserAudio): boolean => volume === 1 && !muted

function parse(raw: string | null): Settings {
  const data = JSON.parse(raw ?? '{}') as Record<string, Partial<UserAudio>>
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, audio]) => typeof audio?.volume === 'number')
      .map(([key, audio]) => [key, { volume: clampVolume(audio.volume!, USER_VOLUME_MAX), muted: audio.muted === true }])
  )
}

async function load(): Promise<Settings> {
  try {
    return parse(await SecureStore.getItemAsync(KEY))
  } catch {
    return {}
  }
}

async function save(settings: Settings): Promise<void> {
  const changed = Object.entries(settings).filter(([, audio]) => !isDefault(audio))
  // Sem Keystore o ajuste só vale até fechar o app.
  await SecureStore.setItemAsync(KEY, JSON.stringify(Object.fromEntries(changed.slice(-MAX_SAVED)))).catch(() => undefined)
}

/** Arrastar o controle muda o volume dezenas de vezes por segundo: salva só quando ele para. */
const SAVE_DELAY_MS = 500
let pending: ReturnType<typeof setTimeout> | undefined

export const useUserAudioStore = create<UserAudioState>()((set, get) => {
  const update = (key: string, change: Partial<UserAudio>): void => {
    const { [key]: before = DEFAULT_USER_AUDIO, ...others } = get().settings
    // Por último: é o ajuste mais recente.
    set({ settings: { ...others, [key]: { ...before, ...change } } })
    clearTimeout(pending)
    pending = setTimeout(() => void save(get().settings), SAVE_DELAY_MS)
  }
  return {
    settings: {},
    hydrate: async () => {
      const saved = await load()
      // O que mudou enquanto lia vale mais.
      set((s) => ({ settings: { ...saved, ...s.settings } }))
    },
    get: (key) => get().settings[key] ?? DEFAULT_USER_AUDIO,
    setVolume: (key, volume) => update(key, { volume: clampVolume(volume, USER_VOLUME_MAX) }),
    toggleMuted: (key) => update(key, { muted: !get().get(key).muted }),
    reset: () => {
      clearTimeout(pending)
      set({ settings: {} })
    }
  }
})
