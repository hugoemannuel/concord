import { useBoostStore, type CallBoost } from '../store/boostStore'
import { useCallStore } from '../../call/store/callStore'

/** O buff de XP da call em que você está, com quantas pessoas ganham (null = sem buff). */
export function useMyCallBoost(): CallBoost | null {
  const callId = useCallStore((s) => s.callId)
  return useBoostStore((s) => (callId ? s.byCall[callId] : undefined) ?? null)
}

/** Percentual do buff de XP da call em que você está (100 = sem buff). */
export function useMyBoostPercent(): number {
  return useMyCallBoost()?.percent ?? 100
}
