import { useAuthStore } from '../../auth/store/authStore'
import type { CallUser } from '../../call/lib/callTypes'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useParticipantsStore } from '../../call/store/participantsStore'
import type { AutoMode, OpenInput, Palpite, PointsView } from '../api/palpites'
import { autoModes, currentFor } from '../lib/palpites'
import { usePalpitesStore } from '../store/palpitesStore'

export type NewPalpite = Omit<OpenInput, 'sharer_id'>

/** O que o painel mostra (as ações vão direto no store). */
export interface PalpitePanelView {
  /** Quem transmite a live do painel. */
  sharer: CallUser
  palpite: Palpite | null
  points: PointsView | null
  myId: string | undefined
  busy: boolean
  error: string | null
  /** Os modos automáticos que a live tem (ver autoModes). */
  autoModes: AutoMode[]
  /** Modero a chamada: posso cancelar qualquer palpite dela. */
  canModerate: boolean
  submit: (input: NewPalpite) => Promise<boolean>
}

const EMPTY: Palpite[] = []

/** Quem transmite: alguém da chamada, ou eu (que não estou na lista de participantes). */
function useSharer(sharerId: string | null): CallUser | null {
  const me = useAuthStore((s) => s.user)
  const person = useParticipantsStore((s) => s.people.find((p) => p.id === sharerId))
  if (!sharerId) return null
  if (me?.id === sharerId) return { id: me.id, username: me.username, display_name: me.display_name }
  return person ?? { id: sharerId, username: '', display_name: 'Alguém' }
}

/** O painel do palpite aberto (o de uma live da chamada em que estou); null = fechado ou fora da prévia do time. */
export function usePalpitePanel(): PalpitePanelView | null {
  const callId = useCallSessionStore((s) => s.callId)
  const myId = useAuthStore((s) => s.user?.id)
  const { panelFor, enabled, points, busy, error, open } = usePalpitesStore()
  const list = usePalpitesStore((s) => (callId ? (s.byCall[callId] ?? EMPTY) : EMPTY))
  const meta = usePalpitesStore((s) => (callId ? s.metaByCall[callId] : undefined))
  const sharer = useSharer(panelFor)
  if (!enabled || !callId || !sharer) return null
  return {
    sharer,
    palpite: currentFor(list, sharer.id),
    points,
    myId,
    busy,
    error,
    autoModes: autoModes(meta, sharer.id),
    canModerate: Boolean(meta?.can_moderate),
    submit: (input) => open(callId, { ...input, sharer_id: sharer.id })
  }
}
