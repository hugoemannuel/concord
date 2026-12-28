import { useEffect, useState } from 'react'
import { fetchGameSuggestions, type GameSuggestionList } from '../api/gameSuggestions'

/** Jogos pedidos, só para o time tech; nulo enquanto carrega, para quem não é do time ou se falhar. */
export function useGameSuggestionList(): GameSuggestionList | null {
  const [view, setView] = useState<GameSuggestionList | null>(null)
  useEffect(() => {
    let alive = true
    fetchGameSuggestions()
      .then((res) => alive && setView(res.can_view ? res : null))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return view
}
