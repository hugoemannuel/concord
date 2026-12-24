import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { linkClickOf, pluginIdFromClick, pluginPath } from '../lib/pluginLink'

/** Link de plugin nosso clicado no chat: abre a tela dele aqui, em vez do navegador. */
export function usePluginLinkClicks(): void {
  const navigate = useNavigate()
  useEffect(() => {
    const onClick = (e: MouseEvent): void => {
      const id = pluginIdFromClick(linkClickOf(e))
      if (!id) return
      e.preventDefault()
      void navigate(pluginPath(id))
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [navigate])
}
