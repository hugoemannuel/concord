// Cópia do desktop (frontend/src/renderer/src/features/salinhasEmJogo/lib/homeMatches.ts): mantenha os dois iguais.
import type { MatchView } from '../api/salinhas'
import { cardAction, mySeat, type Viewer } from './matches'

/** Quantas partidas cada bloco da Home mostra. */
export const HOME_MINE_LIMIT = 2
export const HOME_OPEN_LIMIT = 3

function unique(lists: MatchView[][]): MatchView[] {
  const byId = new Map<string, MatchView>()
  for (const list of lists) for (const m of list) byId.set(m.id, m)
  return [...byId.values()].sort((a, b) => a.starts_at.localeCompare(b.starts_at))
}

/**
 * A coluna da Home: "Suas partidas" (em que a pessoa tem lugar) e "Precisando
 * de gente agora" (as que ela pode pegar ou aceitar já).
 */
export function homeMatches(lists: MatchView[][], viewer: Viewer, now: Date = new Date()): { mine: MatchView[]; open: MatchView[] } {
  const live = unique(lists).filter((m) => m.status === 'open')
  const mine = live.filter((m) => mySeat(m, viewer.userId))
  const open = live.filter((m) => {
    if (mySeat(m, viewer.userId) || new Date(m.starts_at).getTime() <= now.getTime()) return false
    const kind = cardAction(m, viewer).kind
    return kind === 'claim' || kind === 'accept'
  })
  return { mine: mine.slice(0, HOME_MINE_LIMIT), open: open.slice(0, HOME_OPEN_LIMIT) }
}
