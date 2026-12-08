import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  DEFAULT_PREFS,
  legacyPrefs,
  noteSeen,
  PAUSE_MS,
  type ActivityItemKind,
  type ActivityItemPrefs,
  type ActivityPrefs
} from '../lib/activityPrefs'

// Configurações → Atividade: as escolhas de cada pessoa, só neste computador
// (como o liga/desliga de antes). Os stores do jogo e da música leem daqui
// antes de publicar.

interface ActivityPrefsState extends ActivityPrefs {
  noteSeen: (kind: ActivityItemKind, name: string) => void
  setItem: (
    key: string,
    patch: Partial<Pick<ActivityItemPrefs, 'on' | 'showTime' | 'showDetails'>>
  ) => void
  setSharing: (sharing: boolean) => void
  pause: () => void
  resume: () => void
  setNewItemsShown: (shown: boolean) => void
  setSteamOthers: (on: boolean) => void
}

const LEGACY_KEYS = {
  game: 'concord-presence-activity-prefs',
  music: 'concord-listening-prefs'
} as const

function legacyEnabled(raw: string | null): boolean {
  if (!raw) return true
  try {
    return (JSON.parse(raw) as { state?: { enabled?: unknown } }).state?.enabled !== false
  } catch {
    return true
  }
}

/** As opções antigas (Privacidade → Atividade), para quem já tinha desligado algo. */
export function readLegacyPrefs(read: (key: string) => string | null): Partial<ActivityPrefs> {
  return legacyPrefs(legacyEnabled(read(LEGACY_KEYS.game)), legacyEnabled(read(LEGACY_KEYS.music)))
}

function initialPrefs(): ActivityPrefs {
  const storage = typeof window === 'undefined' ? undefined : window.localStorage
  return { ...DEFAULT_PREFS, ...(storage ? readLegacyPrefs((k) => storage.getItem(k)) : {}) }
}

export const useActivityPrefsStore = create<ActivityPrefsState>()(
  persist(
    (set) => ({
      ...initialPrefs(),
      noteSeen: (kind, name) => set((s) => noteSeen(s, kind, name, Date.now())),
      setItem: (key, patch) =>
        set((s) => {
          const item = s.items[key]
          return item ? { items: { ...s.items, [key]: { ...item, ...patch } } } : {}
        }),
      setSharing: (sharing) => set({ sharing, pausedUntil: null }),
      pause: () => set({ pausedUntil: Date.now() + PAUSE_MS }),
      resume: () => set({ pausedUntil: null }),
      setNewItemsShown: (newItemsShown) => set({ newItemsShown }),
      setSteamOthers: (steamOthers) => set({ steamOthers })
    }),
    {
      name: 'concord-activity-prefs',
      partialize: (s) => ({
        items: s.items,
        sharing: s.sharing,
        pausedUntil: s.pausedUntil,
        newItemsShown: s.newItemsShown,
        steamOthers: s.steamOthers,
        legacyHidden: s.legacyHidden
      })
    }
  )
)

/** Uma foto das escolhas (sem as ações), para as funções puras. */
export function currentPrefs(): ActivityPrefs {
  const { items, sharing, pausedUntil, newItemsShown, steamOthers, legacyHidden } =
    useActivityPrefsStore.getState()
  return { items, sharing, pausedUntil, newItemsShown, steamOthers, legacyHidden }
}
