import { createContext, useContext, useEffect, useRef } from 'react'
import { BackHandler } from 'react-native'
import type { BackStep, BackSteps } from '../lib/backSteps'

/** Os passos de voltar da tela em volta (`ScreenShell`): é por eles que o voltar com o dedo passa. */
export const BackStepsContext = createContext<BackSteps | null>(null)

/**
 * Segura o voltar enquanto `active`: o botão (e a borda) do Android e o arrastar da tela. `onBack` devolve true quando já
 * resolveu. Uma inscrição só: quem se inscreve depois atende primeiro.
 */
export function useBackPress(onBack: BackStep, active = true): void {
  const steps = useContext(BackStepsContext)
  const latest = useRef(onBack)
  useEffect(() => {
    latest.current = onBack
  })
  useEffect(() => {
    if (!active) return
    const step = (): boolean => latest.current()
    const sub = BackHandler.addEventListener('hardwareBackPress', step)
    const leave = steps?.add(step)
    return () => {
      sub.remove()
      leave?.()
    }
  }, [active, steps])
}
