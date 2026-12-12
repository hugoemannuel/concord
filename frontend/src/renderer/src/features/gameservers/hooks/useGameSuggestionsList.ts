import { useEffect, useState } from 'react'
import { fetchGameSuggestions, type GameSuggestionsView } from '../api/gameSuggestions'

/** As sugestões recebidas (o servidor só manda a lista ao time tech); null enquanto carrega. */
export function useGameSuggestionsList(): GameSuggestionsView | null {
  const [view, setView] = useState<GameSuggestionsView | null>(null)
  useEffect(() => {
    let alive = true
    fetchGameSuggestions()
      .then((v) => alive && setView(v))
      // Sem rede ou servidor antigo: a seção do time só não aparece.
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return view
}
