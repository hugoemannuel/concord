import { request } from '../../../shared/api/client'

/** Backend: internal/gamesuggestion. */
export interface GameSuggestion {
  id: string
  game: string
  user_id: string
  username: string
  display_name: string
  created_at: string
}

/** Quem pediu um jogo. */
export interface GameSuggester {
  user_id: string
  username: string
  display_name: string
}

/** Um jogo pedido, com todas as sugestões dele juntas (o servidor agrupa). */
export interface GameSuggestionGroup {
  /** A grafia mais usada. */
  game: string
  /** Pessoas diferentes que pediram. */
  people: number
  /** Pedidos (a mesma pessoa pode ter pedido mais de uma vez). */
  requests: number
  last_at: string
  /** Outras grafias do mesmo jogo, da mais usada para a menos. */
  spellings: string[]
  /** Quem pediu, do pedido mais recente ao mais antigo (no máximo 50). */
  suggesters: GameSuggester[]
}

export interface GameSuggestionsView {
  /** As últimas sugestões, uma por linha (o formato de antes do agrupamento). */
  suggestions: GameSuggestion[]
  /** Os jogos pedidos, do mais pedido ao menos (ausente em servidor antigo). */
  groups?: GameSuggestionGroup[]
  /** Quantas sugestões entraram nos grupos. */
  total?: number
  /** É do time tech: vê a lista (para os outros ela vem vazia). */
  can_view: boolean
}

const PATH = '/sugestoes-de-jogos'

export function sendGameSuggestion(game: string): Promise<GameSuggestion> {
  return request<GameSuggestion>(PATH, { method: 'POST', body: JSON.stringify({ game }) })
}

export function fetchGameSuggestions(): Promise<GameSuggestionsView> {
  return request<GameSuggestionsView>(PATH)
}
