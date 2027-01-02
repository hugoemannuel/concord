import { lazy } from 'react'
import { LazyMount } from '../../../../shared/ui/LazyView'
import { useForwardStore } from '../../store/forwardStore'

const ForwardMessageModal = lazy(() => import('./ForwardMessageModal'))

/** Carrega o seletor de encaminhamento de mensagem sob demanda ao abrir. */
function ForwardMessageHost(): React.JSX.Element {
  const open = useForwardStore((s) => Boolean(s.message))
  return (
    <LazyMount when={open}>
      <ForwardMessageModal />
    </LazyMount>
  )
}

export default ForwardMessageHost
