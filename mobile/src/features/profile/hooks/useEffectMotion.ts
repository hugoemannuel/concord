import { useEffectsFocused } from '../components/EffectsFocus'
import { useAppActive, useReduceMotion } from './pauseSignals'
import type { EffectMode } from './useEffectPicture'

/** O que anima no cartão pode rodar agora? "Reduzir movimento" ganha da pausa: o quadro parado continua valendo. */
export function useEffectMotion(): EffectMode {
  const focused = useEffectsFocused()
  const appActive = useAppActive()
  const reduceMotion = useReduceMotion()
  if (reduceMotion) return 'still'
  return focused && appActive ? 'run' : 'pause'
}
