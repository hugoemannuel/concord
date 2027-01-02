import { lazy } from 'react'
import { LazyMount } from '../../../shared/ui/LazyView'
import { useBadgeStore } from '../store/badgeStore'

const BadgesModal = lazy(() => import('./BadgesModal'))

/** Carrega o modal de badges sob demanda ao abrir. */
function BadgesHost(): React.JSX.Element {
  const open = useBadgeStore((s) => Boolean(s.modal))
  return (
    <LazyMount when={open}>
      <BadgesModal />
    </LazyMount>
  )
}

export default BadgesHost
