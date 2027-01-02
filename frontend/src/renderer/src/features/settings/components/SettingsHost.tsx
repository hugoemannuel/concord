import { lazy } from 'react'
import { LazyMount } from '../../../shared/ui/LazyView'
import { useSettingsStore } from '../store/settingsStore'

const SettingsScreen = lazy(() => import('./SettingsScreen'))

/** Carrega a tela de Configurações sob demanda ao abrir. */
function SettingsHost(): React.JSX.Element {
  const open = useSettingsStore((s) => s.open)
  return (
    <LazyMount when={open}>
      <SettingsScreen />
    </LazyMount>
  )
}

export default SettingsHost
