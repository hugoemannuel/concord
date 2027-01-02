import { lazy } from 'react'
import { LazyMount } from '../../../shared/ui/LazyView'
import { selectDraft, useThemeEditorStore } from '../store/themeEditorStore'

const ThemeEditorPanel = lazy(() =>
  import('./editor/ThemeEditorPanel').then((m) => ({ default: m.ThemeEditorPanel }))
)

/** Monta o editor de tema (fica no App: sobrevive a fechar as Configurações). */
export function ThemeEditorHost(): React.JSX.Element {
  const draft = useThemeEditorStore(selectDraft)
  return <LazyMount when={draft}>{draft ? <ThemeEditorPanel draft={draft} /> : null}</LazyMount>
}
