import { ApiError } from '../../../shared/api/client'
import type { CallParticipantInfo, CallStateResponse } from '../api/calls'
import { useCallLockAccessStore } from '../store/callLockAccessStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'
import type { CallUser, VoiceState } from './callTypes'
import { syncLives } from './liveEvents'

const UNKNOWN = 'Usuário'

function toUser(p: CallParticipantInfo): CallUser {
  return {
    id: p.user_id,
    username: p.username ?? '',
    display_name: p.display_name || UNKNOWN,
    avatar_url: p.avatar_url ?? null,
    nameplate_url: p.nameplate_url,
    avatar_decoration_url: p.avatar_decoration_url,
    name_style: p.name_style
  }
}

export function toVoice(p: CallParticipantInfo): VoiceState {
  return {
    muted: Boolean(p.muted),
    deafened: Boolean(p.deafened),
    serverMuted: Boolean(p.server_muted),
    serverDeafened: Boolean(p.server_deafened)
  }
}

/** O estado do `GET /calls/:id/state` no formato das stores: eu fico fora da lista, mas o que um moderador me impôs vem. */
export function stateToPeople(state: CallStateResponse, meId: string | null): { people: CallUser[]; voice: Record<string, VoiceState> } {
  const others = state.participants.filter((p) => p.user_id !== meId)
  return {
    people: others.map(toUser),
    voice: Object.fromEntries(state.participants.map((p) => [p.user_id, toVoice(p)]))
  }
}

/** Quem o servidor não lista e continua na tela: o Maestro (só existe na sala de mídia) e, na DM, quem ainda não atendeu. */
function keepUnlisted(people: CallUser[]): CallUser[] {
  const listed = new Set(people.map((p) => p.id))
  const dm = useCallSessionStore.getState().kind === 'dm'
  const kept = useParticipantsStore.getState().people.filter((p) => !listed.has(p.id) && (p.is_bot || dm))
  return [...people, ...kept]
}

interface ResyncDeps {
  getState: (callId: string) => Promise<CallStateResponse>
  meId: string | null
  /** A chamada acabou enquanto o WebSocket estava fora. */
  onEnded: () => void
}

/**
 * Depois de uma queda do WebSocket, eventos `call:*` se perderam: busca o estado e refaz a lista. 404 ou
 * chamada encerrada fecham a sessão; erro de rede mantém o que já estava (a próxima reconexão tenta de novo).
 */
export async function resyncCall(deps: ResyncDeps): Promise<void> {
  const callId = useCallSessionStore.getState().callId
  if (!callId) return
  try {
    const state = await deps.getState(callId)
    if (!state.call || state.call.status === 'ended') return deps.onEnded()
    const { people, voice } = stateToPeople(state, deps.meId)
    useParticipantsStore.getState().replace(keepUnlisted(people), voice)
    syncLives(state)
    useCallLockAccessStore.getState().setLocked(Boolean(state.call.locked))
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) deps.onEnded()
  }
}
