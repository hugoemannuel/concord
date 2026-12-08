import { useEffect } from 'react'
import { useActivityPrefsStore } from '../store/activityPrefsStore'
import type { ActivityPrefs } from '../lib/activityPrefs'

/**
 * O servidor aceita uma troca por segundo por tipo e ignora o resto: publica
 * de novo depois disso para a última escolha nunca se perder (repetir não
 * avisa ninguém).
 */
export const REPUBLISH_AGAIN_MS = 1_100

/** O que muda o que vai para o servidor (o "visto há" não muda nada). */
function choicesKey(p: ActivityPrefs): string {
  const items = Object.values(p.items)
    .map((i) => `${i.kind}:${i.name}:${+i.on}${+i.showTime}${+i.showDetails}`)
    .join('|')
  return `${+p.sharing}${p.pausedUntil}${+p.newItemsShown}${+p.steamOthers}|${items}`
}

/**
 * Chama `publish` quando Configurações → Atividade muda (e de novo depois do
 * limite do servidor) e quando a pausa termina. Devolve o desligar.
 */
export function watchActivityPrefs(publish: () => void): () => void {
  let again: ReturnType<typeof setTimeout> | undefined
  let pauseEnd: ReturnType<typeof setTimeout> | undefined
  const schedulePauseEnd = (until: number | null): void => {
    clearTimeout(pauseEnd)
    if (until !== null) pauseEnd = setTimeout(publish, Math.max(0, until - Date.now()) + 50)
  }
  schedulePauseEnd(useActivityPrefsStore.getState().pausedUntil)
  const off = useActivityPrefsStore.subscribe((next, prev) => {
    if (next.pausedUntil !== prev.pausedUntil) schedulePauseEnd(next.pausedUntil)
    if (choicesKey(next) === choicesKey(prev)) return
    publish()
    clearTimeout(again)
    again = setTimeout(publish, REPUBLISH_AGAIN_MS)
  })
  return () => {
    off()
    clearTimeout(again)
    clearTimeout(pauseEnd)
  }
}

/** `watchActivityPrefs` enquanto `active` (há login). */
export function useActivityPrefsRepublish(publish: () => void, active: boolean): void {
  useEffect(() => (active ? watchActivityPrefs(publish) : undefined), [publish, active])
}
