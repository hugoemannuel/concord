import { lazy } from 'react'
import { LazyMount } from '../../../shared/ui/LazyView'
import { useUIStore } from '../../../shared/store/uiStore'

const ShortcutsModal = lazy(() => import('./ShortcutsModal'))

/** Carrega o modal de atalhos de teclado sob demanda ao abrir. */
function ShortcutsHost(): React.JSX.Element {
  const open = useUIStore((s) => s.shortcutsModalOpen)
  return (
    <LazyMount when={open}>
      <ShortcutsModal />
    </LazyMount>
  )
}

export default ShortcutsHost
