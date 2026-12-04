import { useState } from 'react'
import type { SearchScope } from '../api/search'
import { isEmptySearch, parseSearchQuery } from '../lib/messageSearch'
import { applySuggestion, searchSuggestions, tokenAtCaret, type SearchChannel, type SearchUser, type Suggestion } from '../lib/searchSuggestions'
import { useSearchStore } from '../store/searchStore'

/** Item do menu: uma sugestão ou o "Mais filtros". */
export type MenuItem = { kind: 'more' } | Suggestion

/** Título da seção do menu, como no desktop. */
export function sectionTitle(items: MenuItem[]): string {
  const first = items[0]
  if (!first || first.kind === 'filter' || first.kind === 'more') return 'Filtros'
  if (first.kind === 'user') return first.key === 'from' ? 'De' : 'Menciona'
  if (first.kind === 'channel') return 'Canais'
  return 'Opções'
}

/**
 * Campo da busca (a MessageSearchBar do desktop sem o teclado físico): o menu sugere filtros e, com um filtro
 * começado, pessoas, canais, tipos e datas; Enviar busca.
 */
export function useSearchBar(scope: SearchScope, options: { users: SearchUser[]; channels: SearchChannel[] }) {
  const run = useSearchStore((s) => s.run)
  const [text, setText] = useState(() => useSearchStore.getState().raw)
  const [caret, setCaret] = useState(text.length)
  const [menuOpen, setMenuOpen] = useState(true)
  const [showMore, setShowMore] = useState(false)

  const token = tokenAtCaret(text, caret)
  const suggestions = menuOpen ? searchSuggestions(token, { isServer: scope.kind === 'server', ...options, showMore }) : []
  const onlyFilters = suggestions.length > 0 && suggestions.every((s) => s.kind === 'filter')
  const items: MenuItem[] = onlyFilters && !token.text && !showMore ? [...suggestions, { kind: 'more' }] : suggestions

  const change = (next: string): void => {
    setText(next)
    setCaret(next.length)
    setMenuOpen(true)
  }

  /** Escolher no menu devolve onde o cursor deve ficar (ou null quando só abriu "Mais filtros"). */
  const choose = (item: MenuItem): number | null => {
    if (item.kind === 'more') {
      setShowMore(true)
      return null
    }
    const next = applySuggestion(text, token, item)
    setText(next.text)
    setCaret(next.caret)
    setMenuOpen(true)
    return next.caret
  }

  const submit = (): void => {
    if (isEmptySearch(parseSearchQuery(text))) return
    setMenuOpen(false)
    void run(scope, text.trim(), { offset: 0 })
  }

  const clear = (): void => {
    setText('')
    setCaret(0)
    setShowMore(false)
    setMenuOpen(true)
    useSearchStore.getState().close()
  }

  return { text, change, select: setCaret, items, menuOpen, openMenu: () => setMenuOpen(true), choose, submit, clear }
}
