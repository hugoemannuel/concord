import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { pluginIdFromClick, pluginPath } from '../lib/pluginLink'

/** Link de plugin nosso clicado no chat: abre a tela dele aqui, em vez do navegador. */
export function usePluginLinkClicks(): void {
  const navigate = useNavigate()
  useEffect(() => {
    const onClick = (e: MouseEvent): void => {
      const anchor = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null
      const { button, ctrlKey, metaKey, shiftKey, defaultPrevented } = e
      const id = pluginIdFromClick({ href: anchor?.href ?? null, button, ctrlKey, metaKey, shiftKey, defaultPrevented })
      if (!id) return
      e.preventDefault()
      void navigate(pluginPath(id))
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [navigate])
}
