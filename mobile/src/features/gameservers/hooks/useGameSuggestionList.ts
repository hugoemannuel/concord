import { useEffect, useState } from 'react'
import { fetchGameSuggestions, type GameSuggestion } from '../api/gameSuggestions'

/** Sugestões recebidas, só para o time tech; nulo enquanto carrega, para quem não é do time ou se falhar. */
export function useGameSuggestionList(): GameSuggestion[] | null {
  const [list, setList] = useState<GameSuggestion[] | null>(null)
  useEffect(() => {
    let alive = true
    fetchGameSuggestions()
      .then((res) => alive && setList(res.can_view ? res.suggestions : null))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return list
}
