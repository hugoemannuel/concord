import { phaseLabel } from '../lib/callLayout'
import { useCallSessionStore } from '../store/callSessionStore'
import { useGroupCall } from './useGroupCalls'

const peopleLabel = (count: number): string => (count === 1 ? '1 pessoa na chamada' : `${count} pessoas na chamada`)

/** O texto embaixo do nome na tela da chamada: a conexão, "Chamando…" (sozinho no grupo) ou quantos estão nela. */
export function useCallStatus(people: number): string {
  const phase = useCallSessionStore((s) => s.phase)
  const conversationId = useCallSessionStore((s) => (s.kind === 'group' ? s.conversationId : null))
  const ringing = (useGroupCall(conversationId)?.ringing.length ?? 0) > 0
  return phaseLabel(phase) || (ringing && people === 1 ? 'Chamando…' : peopleLabel(people))
}
