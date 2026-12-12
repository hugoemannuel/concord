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

export interface GameSuggestionsView {
  suggestions: GameSuggestion[]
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
