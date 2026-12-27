import { create } from 'zustand'
import { sanitizeActivity, type PresenceActivity } from '../lib/presenceActivity'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useChatStore } from '../../chat/store/chatStore'
import { useListeningStore } from './listeningStore'
import { currentPrefs, useActivityPrefsStore } from './activityPrefsStore'
import { gamePayloadFor, type DetectedGame } from '../lib/activityPrefs'

interface PresenceActivityState {
  /** Atividade de cada usuário (só quem o servidor deixa eu ver). */
  byUser: Record<string, PresenceActivity>
  /** Jogo detectado neste PC (só Windows), antes de ir ao servidor. */
  detected: DetectedGame | null
  setActivity: (userId: string, activity: PresenceActivity | null) => void
  /** Carga inicial: quem veio sem atividade na resposta deixa de ter. */
  applyFetched: (requestedIds: string[], fetched: Record<string, unknown>) => void
  setDetected: (game: DetectedGame | null) => void
  /** Manda ao servidor o que vale agora, filtrado por Configurações → Atividade. */
  publishMine: () => void
  reset: () => void
}

export const usePresenceActivityStore = create<PresenceActivityState>()((set, get) => ({
  byUser: {},
  detected: null,
  setActivity: (userId, activity) =>
    set((state) => {
      const next = { ...state.byUser }
      if (activity) next[userId] = activity
      else delete next[userId]
      return { byUser: next }
    }),
  applyFetched: (requestedIds, fetched) => {
    // A mesma resposta traz a música (campo listening).
    useListeningStore.getState().applyFetched(requestedIds, fetched)
    set((state) => {
      const next = { ...state.byUser }
      for (const id of requestedIds) {
        const activity = sanitizeActivity(fetched[id])
        if (activity) next[id] = activity
        else delete next[id]
      }
      return { byUser: next }
    })
  },
  setDetected: (detected) => {
    set({ detected })
    if (detected) {
      const kind = detected.kind === 'app' ? 'app' : 'jogo'
      useActivityPrefsStore.getState().noteSeen(kind, detected.name)
    }
    get().publishMine()
  },
  publishMine: () => {
    const payload = gamePayloadFor(get().detected, currentPrefs(), Date.now())
    const { sendEvent } = useChatStore.getState()
    if (payload) sendEvent('activity:set', payload)
    else sendEvent('activity:clear', {})
  },
  reset: () => {
    useListeningStore.getState().reset()
    set({ byUser: {}, detected: null })
  }
}))

/** Atividade (jogo) de um usuário, ou null. */
export function useActivity(userId: string | undefined): PresenceActivity | null {
  return usePresenceActivityStore((s) => (userId ? (s.byUser[userId] ?? null) : null))
}

/** Está na chamada em andamento comigo (ou sou eu nela). */
export function useInVoice(userId: string): boolean {
  const meId = useAuthStore((s) => s.user?.id)
  const inCall = useCallStore((s) => s.status === 'active')
  const isParticipant = useCallStore((s) => s.participants.some((p) => p.id === userId))
  return inCall && (userId === meId || isParticipant)
}
