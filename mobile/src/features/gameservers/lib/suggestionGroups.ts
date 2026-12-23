import type { GameSuggestionGroup, GameSuggestionList } from '../api/gameSuggestions'
import { suggestionWhen } from './gameSuggestion'

// Lista do time: os jogos pedidos, agrupados pelo servidor
// (backend internal/gamesuggestion/group.go). Mesma regra do desktop.

/** Os grupos do servidor; servidor de antes do agrupamento: cada sugestão é um jogo. */
export function groupsOf(view: GameSuggestionList): GameSuggestionGroup[] {
  if (view.groups) return view.groups
  return view.suggestions.map((s) => ({
    game: s.game,
    people: 1,
    requests: 1,
    last_at: s.created_at,
    spellings: [],
    suggesters: [{ user_id: s.user_id, username: s.username, display_name: s.display_name }]
  }))
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** "3 pessoas · 4 pedidos · último em 23/12/2026, 15:00" (pedidos só se alguém repetiu). */
export function groupLine(g: GameSuggestionGroup): string {
  const parts = [plural(g.people, 'pessoa', 'pessoas')]
  if (g.requests > g.people) parts.push(plural(g.requests, 'pedido', 'pedidos'))
  parts.push(`último em ${suggestionWhen(g.last_at)}`)
  return parts.join(' · ')
}

/** "Ana, @bia e mais 1": quem pediu (nome, ou o @ sem nome). */
export function suggestersLine(g: GameSuggestionGroup): string {
  const names = g.suggesters.map((p) => p.display_name || `@${p.username}`).join(', ')
  const hidden = g.people - g.suggesters.length
  return hidden > 0 ? `${names} e mais ${hidden}` : names
}
