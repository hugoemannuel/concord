import { useEffect } from 'react'
import { nameVoteLinkClicked } from '../lib/inviteLink'
import { useNameVoteStore } from '../store/nameVoteStore'

/** Clicar no link do convite (na DM do Salinha Bot) abre o modal, sem ir ao navegador. */
export function useNameVoteLinkClicks(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    const onClick = (e: MouseEvent): void => {
      const anchor = e.target instanceof Element ? e.target.closest('a[href]') : null
      const href = anchor instanceof HTMLAnchorElement ? anchor.href : null
      const { button, ctrlKey, metaKey, shiftKey, altKey, defaultPrevented } = e
      if (!nameVoteLinkClicked({ href, button, ctrlKey, metaKey, shiftKey, altKey, defaultPrevented })) return
      e.preventDefault()
      useNameVoteStore.getState().show()
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [enabled])
}
