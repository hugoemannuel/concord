import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { listFavoriteSounds, listMySounds, setFavoriteSound, type FavoriteSound, type ServerSounds, type SoundboardSound } from '../api/soundboard'

const KEY = 'salinha-soundboard'
const DEFAULT_VOLUME = 0.8

/** O som que alguém está tocando agora (selo no quadro). `token` separa um toque do seguinte. */
export interface ActivePlay {
  soundId: string
  name: string
  emoji: string | null
  token: number
}

interface SoundboardState {
  groups: ServerSounds[]
  favorites: FavoriteSound[]
  loaded: boolean
  volume: number
  /** userId → som tocando agora na minha chamada. */
  plays: Record<string, ActivePlay>
  load: () => Promise<void>
  toggleFavorite: (soundId: string) => Promise<void>
  setVolume: (volume: number) => void
  hydrate: () => Promise<void>
  startPlay: (userId: string, sound: { id: string; name: string; emoji?: string | null }) => number
  endPlay: (userId: string, token: number) => void
  clearPlays: () => void
  /** soundboard:created / updated / deleted: mantém a lista carregada em dia. */
  applySoundEvent: (event: WsEvent) => void
}

let nextToken = 1
const clamp = (v: number): number => Math.min(1, Math.max(0, v))

type SoundPayload = { server_id?: string; sound?: SoundboardSound; sound_id?: string }

function editGroups(groups: ServerSounds[], serverId: string, edit: (sounds: SoundboardSound[]) => SoundboardSound[]): ServerSounds[] {
  return groups.map((g) => (g.server_id === serverId ? { ...g, sounds: edit(g.sounds) } : g))
}

const SOUND_EDITS: Record<string, (p: SoundPayload) => ((sounds: SoundboardSound[]) => SoundboardSound[]) | null> = {
  'soundboard:created': (p) => (p.sound ? (sounds) => [p.sound!, ...sounds.filter((s) => s.id !== p.sound!.id)] : null),
  'soundboard:updated': (p) => (p.sound ? (sounds) => sounds.map((s) => (s.id === p.sound!.id ? p.sound! : s)) : null),
  'soundboard:deleted': (p) => (p.sound_id ? (sounds) => sounds.filter((s) => s.id !== p.sound_id) : null)
}

export const useSoundboardStore = create<SoundboardState>()((set, get) => ({
  groups: [],
  favorites: [],
  loaded: false,
  volume: DEFAULT_VOLUME,
  plays: {},

  load: async () => {
    const [groups, favorites] = await Promise.allSettled([listMySounds(), listFavoriteSounds()])
    set((s) => ({
      groups: groups.status === 'fulfilled' ? groups.value : s.groups,
      favorites: favorites.status === 'fulfilled' ? favorites.value : s.favorites,
      loaded: s.loaded || groups.status === 'fulfilled'
    }))
  },

  toggleFavorite: async (soundId) => {
    const favorite = !get().favorites.some((f) => f.id === soundId)
    set({ favorites: await setFavoriteSound(soundId, favorite) })
  },

  setVolume: (volume) => {
    const clamped = clamp(volume)
    set({ volume: clamped })
    SecureStore.setItemAsync(KEY, JSON.stringify({ volume: clamped })).catch(() => undefined)
  },

  hydrate: async () => {
    try {
      const data = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? 'null') as { volume?: unknown } | null
      if (typeof data?.volume === 'number') set({ volume: clamp(data.volume) })
    } catch {
      // sem Keystore: fica o padrão
    }
  },

  startPlay: (userId, sound) => {
    const token = nextToken++
    set((s) => ({ plays: { ...s.plays, [userId]: { soundId: sound.id, name: sound.name, emoji: sound.emoji ?? null, token } } }))
    return token
  },

  endPlay: (userId, token) =>
    set((s) => {
      if (s.plays[userId]?.token !== token) return s
      const plays = { ...s.plays }
      delete plays[userId]
      return { plays }
    }),

  clearPlays: () => set({ plays: {} }),

  applySoundEvent: (event) => {
    const p = (event.payload ?? {}) as SoundPayload
    const edit = SOUND_EDITS[event.type]?.(p)
    if (!edit || !p.server_id) return
    set((s) => ({
      groups: editGroups(s.groups, p.server_id!, edit),
      favorites: event.type === 'soundboard:deleted' ? s.favorites.filter((f) => f.id !== p.sound_id) : s.favorites
    }))
  }
}))
