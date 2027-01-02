import { lazy } from 'react'
import { LazyMount } from '../../../shared/ui/LazyView'
import { useServerSettingsStore } from '../store/serverSettingsStore'

const ServerSettingsScreen = lazy(() => import('./ServerSettingsScreen'))

/** Carrega as Configurações do servidor sob demanda ao abrir. */
function ServerSettingsHost(): React.JSX.Element {
  const open = useServerSettingsStore((s) => s.open)
  return (
    <LazyMount when={open}>
      <ServerSettingsScreen />
    </LazyMount>
  )
}

export default ServerSettingsHost
