import { lazy } from 'react'
import { LazyMount } from '../../../shared/ui/LazyView'
import { useServerLevelUpStore } from '../store/serverLevelUpStore'

const ServerLevelUpOverlay = lazy(() => import('./ServerLevelUpOverlay'))

/** Carrega o overlay de subida de nível do servidor sob demanda. */
function ServerLevelUpHost(): React.JSX.Element {
  const open = useServerLevelUpStore((s) => Boolean(s.current))
  return (
    <LazyMount when={open}>
      <ServerLevelUpOverlay />
    </LazyMount>
  )
}

export default ServerLevelUpHost
