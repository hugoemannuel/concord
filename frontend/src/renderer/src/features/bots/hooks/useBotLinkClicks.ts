import { useEffect } from 'react'
import { openBotLink } from '../lib/openBotLink'

/** Escuta os links de adicionar bot clicados em qualquer lugar do app. */
export function useBotLinkClicks(): void {
  useEffect(() => {
    document.addEventListener('click', openBotLink, true)
    return () => document.removeEventListener('click', openBotLink, true)
  }, [])
}
