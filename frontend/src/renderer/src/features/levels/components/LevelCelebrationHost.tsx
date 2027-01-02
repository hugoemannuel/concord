import { lazy } from 'react'
import { LazyMount } from '../../../shared/ui/LazyView'
import { useScreenCelebration } from '../hooks/useScreenCelebration'

const LevelUpScreen = lazy(() => import('./LevelUpScreen'))
const LevelUpMilestone = lazy(() => import('./LevelUpMilestone'))

/** Carrega as celebrações de nível em tela cheia sob demanda ao ativar. */
function LevelCelebrationHost(): React.JSX.Element {
  const active = Boolean(useScreenCelebration())
  return (
    <LazyMount when={active}>
      <LevelUpScreen />
      <LevelUpMilestone />
    </LazyMount>
  )
}

export default LevelCelebrationHost
