import { request } from '../../../shared/api/client'

/** Sugestão recém-criada (backend: internal/gamesuggestion). */
export interface CreatedSuggestion {
  id: string
  game: string
  user_id: string
  created_at: string
}

/** Uma sugestão na lista do time tech. */
export interface GameSuggestion extends CreatedSuggestion {
  username: string
  display_name: string
}

export interface GameSuggestionList {
  suggestions: GameSuggestion[]
  /** Só o time tech vê a lista; os outros recebem vazia e false. */
  can_view: boolean
}

export function sendGameSuggestion(game: string): Promise<CreatedSuggestion> {
  return request<CreatedSuggestion>('/sugestoes-de-jogos', { method: 'POST', body: JSON.stringify({ game }) })
}

export function fetchGameSuggestions(): Promise<GameSuggestionList> {
  return request<GameSuggestionList>('/sugestoes-de-jogos')
}
