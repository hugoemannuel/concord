import {
  suggestionKeyAction,
  type SuggestionKey,
  type SuggestionKeyAction,
  type SuggestionMenu
} from '../../../shared/lib/suggestionNav'

interface FieldKey extends SuggestionKey {
  nativeEvent: { isComposing: boolean }
  preventDefault: () => void
}

const RUN: Record<SuggestionKeyAction, (menu: SuggestionMenu, key: string) => void> = {
  step: (menu, key) => menu.step(key === 'ArrowDown' ? 1 : -1),
  pick: (menu) => menu.pickHighlighted(),
  close: (menu) => menu.close()
}

/** Teclado da lista do @ no texto do post; com ela fechada, a tecla segue para o campo. */
export function mentionKeyDown(e: FieldKey, menu: SuggestionMenu): void {
  if (menu.count === 0 || e.nativeEvent.isComposing) return
  const action = suggestionKeyAction(e, menu.highlight >= 0)
  if (!action) return
  e.preventDefault()
  RUN[action](menu, e.key)
}
