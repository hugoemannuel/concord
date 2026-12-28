import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useBoostStore, type CallBoost } from '../store/boostStore'

/** O bônus de XP da call em que estou, com quantas pessoas ganham (null = sem bônus). */
export function useMyCallBoost(): CallBoost | null {
  const callId = useCallSessionStore((s) => s.callId)
  return useBoostStore((s) => (callId ? s.byCall[callId] : undefined) ?? null)
}

/** Percentual do bônus de XP da call em que estou (100 = sem bônus). */
export function useMyBoostPercent(): number {
  return useMyCallBoost()?.percent ?? 100
}
