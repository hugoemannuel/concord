import { phaseLabel } from '../lib/callLayout'
import { useCallEntryStore } from '../store/callEntryStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useGroupCall } from './useGroupCalls'

const peopleLabel = (count: number): string => (count === 1 ? '1 pessoa na chamada' : `${count} pessoas na chamada`)

/** Para onde estou entrando enquanto a chamada nova não começa; null com uma chamada em andamento. */
function useEntering(): string | null {
  const idle = useCallSessionStore((s) => s.phase === 'idle')
  const entering = useCallEntryStore((s) => s.entering?.name ?? null)
  return idle ? entering : null
}

/** O nome na tela da chamada: o da chamada, ou o de onde estou entrando. */
export function useCallName(): string {
  const name = useCallSessionStore((s) => s.name)
  return useEntering() ?? name
}

/** Não há chamada nem entrada em andamento: a tela da chamada não tem o que mostrar. */
export function useCallOver(): boolean {
  const idle = useCallSessionStore((s) => s.phase === 'idle')
  return useEntering() === null && idle
}

/** O texto embaixo do nome na tela da chamada: a conexão, "Chamando…" (sozinho no grupo) ou quantos estão nela. */
export function useCallStatus(people: number): string {
  const phase = useCallSessionStore((s) => s.phase)
  const conversationId = useCallSessionStore((s) => (s.kind === 'group' ? s.conversationId : null))
  const ringing = (useGroupCall(conversationId)?.ringing.length ?? 0) > 0
  if (useEntering() !== null) return phaseLabel('connecting')
  return phaseLabel(phase) || (ringing && people === 1 ? 'Chamando…' : peopleLabel(people))
}
