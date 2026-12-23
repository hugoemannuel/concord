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
  /** Outras grafias do mesmo jogo. */
  spellings: string[]
  /** Quem pediu, do pedido mais recente ao mais antigo (no máximo 50). */
  suggesters: GameSuggester[]
}

export interface GameSuggestionList {
  /** As últimas sugestões, uma por linha (o formato de antes do agrupamento). */
  suggestions: GameSuggestion[]
  /** Os jogos pedidos, do mais pedido ao menos (ausente em servidor antigo). */
  groups?: GameSuggestionGroup[]
  /** Quantas sugestões entraram nos grupos. */
  total?: number
  /** Só o time tech vê a lista; os outros recebem vazia e false. */
  can_view: boolean
}

export function sendGameSuggestion(game: string): Promise<CreatedSuggestion> {
  return request<CreatedSuggestion>('/sugestoes-de-jogos', { method: 'POST', body: JSON.stringify({ game }) })
}

export function fetchGameSuggestions(): Promise<GameSuggestionList> {
  return request<GameSuggestionList>('/sugestoes-de-jogos')
}
