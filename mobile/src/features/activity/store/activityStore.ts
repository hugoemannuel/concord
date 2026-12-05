import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { fetchActivities } from '../api/activities'
import { sanitizeGame, sanitizeListening, type UserActivity } from '../lib/friendActivity'

interface ActivityState {
  /** Só quem tem jogo ou música agora. */
  byUser: Record<string, UserActivity>
  load: (userIds: string[]) => Promise<void>
  /** presence:activity do WebSocket. */
  applyWsEvent: (event: WsEvent) => void
}

function withUser(byUser: Record<string, UserActivity>, id: string, activity: UserActivity): Record<string, UserActivity> {
  const next = { ...byUser }
  if (activity.game || activity.listening) next[id] = activity
  else delete next[id]
  return next
}

/** Tira os campos vazios (null vira ausente). */
function compact(game: UserActivity['game'] | null, listening: UserActivity['listening'] | null): UserActivity {
  return { ...(game ? { game } : {}), ...(listening ? { listening } : {}) }
}

export const useActivityStore = create<ActivityState>()((set) => ({
  byUser: {},
  load: async (userIds) => {
    let fetched: Record<string, unknown>
    try {
      fetched = await fetchActivities(userIds)
    } catch {
      return
    }
    set((s) => {
      let byUser = s.byUser
      for (const id of userIds) {
        const entry = fetched[id] as { listening?: unknown } | undefined
        byUser = withUser(byUser, id, compact(sanitizeGame(entry), sanitizeListening(entry?.listening)))
      }
      return { byUser }
    })
  },
  applyWsEvent: (event) => {
    if (event.type !== 'presence:activity') return
    const p = (event.payload ?? {}) as { user_id?: unknown; activity?: unknown; listening?: unknown }
    if (typeof p.user_id !== 'string' || !p.user_id) return
    const id = p.user_id
    set((s) => {
      // Servidor antigo não manda "listening": a música fica como estava.
      const listening = 'listening' in p ? sanitizeListening(p.listening) : (s.byUser[id]?.listening ?? null)
      return { byUser: withUser(s.byUser, id, compact(sanitizeGame(p.activity), listening)) }
    })
  }
}))
