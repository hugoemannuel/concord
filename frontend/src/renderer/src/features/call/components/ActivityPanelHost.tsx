import { lazy } from 'react'
import { IS_WEB } from '../../../shared/lib/config'
import { LazyMount } from '../../../shared/ui/LazyView'
import { useActivityStore } from '../../activity/store/activityStore'

const ActivityPanel = lazy(() => import('./ActivityPanel'))

/** Carrega o painel web de atividade sob demanda quando há jogo local aberto. */
function ActivityPanelHost(): React.JSX.Element {
  const hasLocal = useActivityStore((s) => Boolean(s.local))
  return (
    <LazyMount when={IS_WEB && hasLocal}>
      <ActivityPanel />
    </LazyMount>
  )
}

export default ActivityPanelHost
