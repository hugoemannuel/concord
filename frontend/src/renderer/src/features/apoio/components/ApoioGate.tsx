import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useApoioEvents } from '../hooks/useApoioEvents'
import { useApoioStore } from '../store/apoioStore'
import ApoioModal from './ApoioModal'

/** Carrega a campanha depois do login e mostra a janela quando aberta. */
function ApoioGate(): React.JSX.Element | null {
  const logged = useAuthStore((s) => Boolean(s.accessToken))
  const view = useApoioStore((s) => s.view)
  const open = useApoioStore((s) => s.open)
  useApoioEvents(logged)

  useEffect(() => {
    if (logged) void useApoioStore.getState().load()
    else useApoioStore.getState().reset()
  }, [logged])

  if (!open || !view) return null
  return <ApoioModal view={view} />
}

export default ApoioGate
