import { useEffect } from 'react'
import { useCallStore } from '../../call/store/callStore'
import { showToast } from '../../../shared/store/toastStore'
import { createPendingAuthorize } from '../lib/pendingAuthorize'

/** Link salinha://autorizar?… (o main guarda até aqui buscar): abre a página do pedido. */
export function useAuthorizeLinks(navigate: (path: string) => void): void {
  useEffect(() => {
    const links = window.api?.authorizeLinks
    if (!links) return
    const pending = createPendingAuthorize({
      inCall: () => useCallStore.getState().status !== 'idle',
      navigate,
      warn: () =>
        showToast.info(
          'Um programa quer usar a sua conta. O pedido abre quando a chamada terminar.'
        )
    })
    const take = (): void => void links.takePending().then(pending.offer)
    take()
    const offLinks = links.onPending(take)
    const offCall = useCallStore.subscribe(pending.flush)
    return () => {
      offLinks()
      offCall()
    }
  }, [navigate])
}
