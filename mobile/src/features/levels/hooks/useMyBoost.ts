import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useBoostStore } from '../store/boostStore'

/** Percentual do bônus de XP da call em que estou (100 = sem bônus). */
export function useMyBoostPercent(): number {
  const callId = useCallSessionStore((s) => s.callId)
  return useBoostStore((s) => (callId ? s.byCall[callId]?.percent : undefined) ?? 100)
}
