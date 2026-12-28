import { File, Paths } from 'expo-file-system'
import { create } from 'zustand'
import { useAuthStore } from '../../auth/store/authStore'
import { rankUses, recordUse, type UseMap } from '../lib/frecency'

// O que a pessoa mais usa, neste aparelho e por conta: emoji comum, emoji personalizado de qualquer servidor
// ("custom:<id>") e figurinha (o id). Adaptado do desktop (emojis/store/recentExpressions.ts), que guarda no navegador.

export type RecentKind = 'emoji' | 'sticker'
type Uses = Record<RecentKind, UseMap>

interface RecentState extends Uses {
  /** De quem são os usos carregados. */
  userId: string | null
  load: () => void
  record: (kind: RecentKind, key: string) => void
}

const NONE: Uses = { emoji: {}, sticker: {} }

const fileOf = (userId: string): File => new File(Paths.document, `recent-expressions-${userId}.json`)

function read(userId: string): Uses {
  try {
    const file = fileOf(userId)
    return file.exists ? { ...NONE, ...JSON.parse(file.textSync()) } : NONE
  } catch {
    return NONE
  }
}

function write(userId: string, uses: Uses): void {
  try {
    const file = fileOf(userId)
    if (!file.exists) file.create()
    file.writeSync(JSON.stringify(uses))
  } catch {
    // Sem espaço no aparelho: vale só até fechar o app.
  }
}

export const useRecentExpressions = create<RecentState>()((set, get) => ({
  ...NONE,
  userId: null,
  load: () => {
    const userId = useAuthStore.getState().user?.id ?? null
    if (userId !== get().userId) set({ userId, ...(userId ? read(userId) : NONE) })
  },
  record: (kind, key) => {
    get().load()
    set((s) => ({ [kind]: recordUse(s[kind], key, Date.now()) }))
    const { userId, emoji, sticker } = get()
    if (userId) write(userId, { emoji, sticker })
  }
}))

export const rankedRecent = (map: UseMap): string[] => rankUses(map, Date.now())
