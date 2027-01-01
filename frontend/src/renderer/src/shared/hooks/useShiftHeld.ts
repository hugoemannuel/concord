import { useSyncExternalStore } from 'react'
import { createShiftHeld } from '../lib/shiftHeld'

const shift = createShiftHeld(() => window)
const off = (): boolean => false
const noSubscription = (): (() => void) => () => {}

/** O Shift está apertado (sem ser para digitar ou selecionar texto)? Só ouve o teclado com `enabled`. */
export function useShiftHeld(enabled: boolean): boolean {
  const getSnapshot = enabled ? shift.isHeld : off
  return useSyncExternalStore(enabled ? shift.subscribe : noSubscription, getSnapshot, getSnapshot)
}
