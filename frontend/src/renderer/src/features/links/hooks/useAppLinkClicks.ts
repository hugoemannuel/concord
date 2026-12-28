import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { showToast } from '../../../shared/store/toastStore'
import { serverOrigins } from '../../servers/lib/appInviteLink'
import { useServerStore } from '../../servers/store/serverStore'
import { appPathFromClick, linkClickOf, serverIdOfPath } from '../lib/appRouteLink'

/** O link é de um servidor de que a pessoa não participa: a tela dele ficaria carregando para sempre. */
function isForeignServer(path: string): boolean {
  const { servers, serversLoaded } = useServerStore.getState()
  const id = serverIdOfPath(path)
  return id !== null && serversLoaded && !servers.some((s) => s.id === id)
}

/** Link de uma tela da Salinha tocado em qualquer lugar do app: abre aqui, em vez do navegador. */
export function useAppLinkClicks(): void {
  const navigate = useNavigate()
  useEffect(() => {
    const onClick = (e: MouseEvent): void => {
      const path = appPathFromClick(linkClickOf(e), serverOrigins())
      if (!path) return
      e.preventDefault()
      if (isForeignServer(path)) showToast.error('Você não faz parte deste servidor.')
      else void navigate(path)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [navigate])
}
