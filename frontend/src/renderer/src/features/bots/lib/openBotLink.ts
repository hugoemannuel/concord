import { serverOrigins } from '../../servers/lib/appInviteLink'
import { useAddBotStore } from '../store/addBotStore'
import { botIdFromClick } from './addBotLink'

/** Clique num link de bot nosso: abre a confirmação aqui, em vez do navegador. */
export function openBotLink(e: MouseEvent): void {
  const anchor = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null
  const { button, ctrlKey, metaKey, shiftKey, defaultPrevented } = e
  const click = { href: anchor?.href ?? null, button, ctrlKey, metaKey, shiftKey, defaultPrevented }
  const id = botIdFromClick(click, serverOrigins())
  if (!id) return
  e.preventDefault()
  useAddBotStore.getState().open(id)
}
