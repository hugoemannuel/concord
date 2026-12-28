// Cópia do desktop (frontend/src/renderer/src/features/gameservers/lib/suggestionGroups.ts): mantenha os dois iguais.
import type { GameSuggestionGroup, GameSuggestionList } from '../api/gameSuggestions'

// Lista do time: os jogos pedidos, agrupados pelo servidor
// (internal/gamesuggestion/group.go).

/** Os grupos e o total de sugestões. Servidor de antes do agrupamento: cada sugestão é um jogo. */
export function groupsOf(view: GameSuggestionList): { groups: GameSuggestionGroup[]; total: number } {
  if (view.groups) return { groups: view.groups, total: view.total ?? view.suggestions.length }
  const groups = view.suggestions.map((s) => ({
    game: s.game,
    people: 1,
    requests: 1,
    last_at: s.created_at,
    spellings: [],
    suggesters: [{ user_id: s.user_id, username: s.username, display_name: s.display_name }]
  }))
  return { groups, total: view.suggestions.length }
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

export const peopleLabel = (n: number): string => plural(n, 'pessoa', 'pessoas')

/** "4 pedidos", só quando alguém pediu o jogo mais de uma vez. */
export function requestsLabel(g: GameSuggestionGroup): string | null {
  return g.requests > g.people ? plural(g.requests, 'pedido', 'pedidos') : null
}

/** "70 sugestões · 35 jogos". */
export function summaryLabel(total: number, games: number): string {
  return `${plural(total, 'sugestão', 'sugestões')} · ${plural(games, 'jogo', 'jogos')}`
}

/** Sem acento e sem maiúscula, para a busca. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

/** Os jogos cujo nome (ou outra grafia) contém a busca. */
export function filterGroups(groups: GameSuggestionGroup[], query: string): GameSuggestionGroup[] {
  const q = fold(query)
  if (!q) return groups
  return groups.filter((g) => [g.game, ...g.spellings].some((name) => fold(name).includes(q)))
}

/** Largura da barra (0 a 100), proporcional ao jogo mais pedido, com um mínimo visível. */
export function barPercent(people: number, max: number): number {
  if (max <= 0 || people <= 0) return 0
  return Math.max(4, Math.round((people / max) * 100))
}

/** Quantas pessoas pediram e não couberam na lista do grupo. */
export function hiddenSuggesters(g: GameSuggestionGroup): number {
  return Math.max(0, g.people - g.suggesters.length)
}
