import type { MatchView } from '../api/salinhas'
import { freeSeats, startsLabel } from './matches'
import { showsInServer } from './team'

/** Uma linha da seção "Salinhas em Jogo" na lista de canais. */
export interface ServerMatchRow {
  id: string
  title: string
  sub: string
  tag: 'ACEITO' | null
}

/** Quantas partidas a seção mostra (o resto fica em "Ver todas"). */
export const SERVER_SECTION_LIMIT = 4

/** Partidas abertas do servidor, filtradas pelo nome do jogo. */
export function filterServerMatchesByGame(matches: MatchView[], query: string): MatchView[] {
  const normalized = query.trim().toLocaleLowerCase()
  return matches.filter(
    (match) => match.status === 'open' && match.game.toLocaleLowerCase().includes(normalized)
  )
}

function sub(match: MatchView, serverId: string, now: Date): string {
  const at = startsLabel(match.starts_at, now)
  if (match.server.id === serverId) return `deste servidor, ${at}`
  if (match.challenger?.id === serverId) return `contra ${match.server.name}, ${at}`
  if (match.kind === 'duelo') return `${match.server.name} desafia, ${at}`
  const free = freeSeats(match)
  return `${match.server.name}, ${free === 1 ? '1 vaga' : `${free} vagas`}, ${at}`
}

/** As partidas da seção: sem repetir, da mais próxima à mais distante. */
export function serverMatchRows(
  lists: MatchView[][],
  serverId: string,
  now: Date = new Date()
): ServerMatchRow[] {
  const byId = new Map<string, MatchView>()
  for (const list of lists) for (const m of list) byId.set(m.id, m)
  return [...byId.values()]
    .filter((m) => showsInServer(m, serverId, now))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .slice(0, SERVER_SECTION_LIMIT)
    .map((m) => ({
      id: m.id,
      title: `${m.game} · ${m.kind === 'duelo' ? 'desafio' : 'vagas'}`,
      sub: sub(m, serverId, now),
      tag: m.challenger?.id === serverId ? 'ACEITO' : null
    }))
}
