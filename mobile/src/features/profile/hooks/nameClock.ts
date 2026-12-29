import { useEffect } from 'react'
import { AccessibilityInfo, Animated, AppState, Easing } from 'react-native'
import { create } from 'zustand'
import { useEffectsFocused } from '../components/EffectsFocus'

// Os nomes animados de uma lista andam todos pelo mesmo relógio: uma animação só por duração, na thread de
// interface, ligada enquanto algum nome a usa. Nada roda em JS por quadro.

interface Clock {
  value: Animated.Value
  users: number
  loop: Animated.CompositeAnimation | null
}

const clocks = new Map<number, Clock>()

function clockOf(ms: number): Clock {
  let clock = clocks.get(ms)
  if (!clock) {
    clock = { value: new Animated.Value(0), users: 0, loop: null }
    clocks.set(ms, clock)
  }
  return clock
}

function hold(ms: number): () => void {
  const clock = clockOf(ms)
  if (clock.users++ === 0) {
    clock.value.setValue(0)
    clock.loop = Animated.loop(Animated.timing(clock.value, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }))
    clock.loop.start()
  }
  return () => {
    if (--clock.users > 0) return
    clock.loop?.stop()
    clock.loop = null
  }
}

/** O valor de 0 a 1 que recomeça a cada `ms`. */
export function useNameClock(ms: number): Animated.Value {
  useEffect(() => hold(ms), [ms])
  return clockOf(ms).value
}

interface MotionState {
  active: boolean
  reduce: boolean
}

/** App em segundo plano e "Remover animações": uma escuta só para todos os nomes. */
export const useNameMotionStore = create<MotionState>(() => ({ active: true, reduce: false }))

let watching = false
function watch(): void {
  if (watching) return
  watching = true
  AppState.addEventListener('change', (state) => useNameMotionStore.setState({ active: state !== 'background' && state !== 'inactive' }))
  AccessibilityInfo.isReduceMotionEnabled().then(
    (reduce) => useNameMotionStore.setState({ reduce }),
    () => undefined
  )
  AccessibilityInfo.addEventListener('reduceMotionChanged', (reduce) => useNameMotionStore.setState({ reduce }))
}

/** O nome pode se mexer agora? Não com o app em segundo plano, outra tela por cima ou "Remover animações". */
export function useNameMotion(): boolean {
  useEffect(watch, [])
  const allowed = useNameMotionStore((s) => s.active && !s.reduce)
  return useEffectsFocused() && allowed
}
