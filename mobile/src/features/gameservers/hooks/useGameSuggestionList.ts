import { useEffect, useState } from 'react'
import { fetchGameSuggestions, type GameSuggestionGroup } from '../api/gameSuggestions'
import { groupsOf } from '../lib/suggestionGroups'

/** Jogos pedidos (agrupados), só para o time tech; nulo enquanto carrega, para quem não é do time ou se falhar. */
export function useGameSuggestionList(): GameSuggestionGroup[] | null {
  const [list, setList] = useState<GameSuggestionGroup[] | null>(null)
  useEffect(() => {
    let alive = true
    fetchGameSuggestions()
      .then((res) => alive && setList(res.can_view ? groupsOf(res) : null))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return list
}
