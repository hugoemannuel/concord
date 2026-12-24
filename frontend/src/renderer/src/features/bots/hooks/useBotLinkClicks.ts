import { useEffect } from 'react'
import { serverOrigins } from '../../servers/lib/appInviteLink'
import { botIdFromClick } from '../lib/addBotLink'
import { useAddBotStore } from '../store/addBotStore'

/** Link de adicionar bot clicado no chat: abre a confirmação aqui, em vez do navegador. */
export function useBotLinkClicks(): void {
  useEffect(() => {
    const onClick = (e: MouseEvent): void => {
      const anchor = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null
      const { button, ctrlKey, metaKey, shiftKey, defaultPrevented } = e
      const click = { href: anchor?.href ?? null, button, ctrlKey, metaKey, shiftKey, defaultPrevented }
      const id = botIdFromClick(click, serverOrigins())
      if (!id) return
      e.preventDefault()
      useAddBotStore.getState().open(id)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
}
