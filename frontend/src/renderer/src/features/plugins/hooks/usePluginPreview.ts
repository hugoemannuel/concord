import { useEffect, useState } from 'react'
import { createPreview } from '../api/authoring'
import type { PluginSourceCode } from '../lib/ai/source'
import { pluginErrorText } from '../lib/pluginErrors'

/** Quanto esperar depois da última tecla para atualizar a prévia. */
const DEBOUNCE_MS = 700

export interface PreviewState {
  /** O endereço da página pronta; null = ainda não há. */
  path: string | null
  error: string | null
}

/** A prévia do que está escrito, sem publicar. Atualiza quando a pessoa para de digitar. */
export function usePluginPreview({ html, permissions }: Pick<PluginSourceCode, 'html' | 'permissions'>): PreviewState {
  const [state, setState] = useState<PreviewState>({ path: null, error: null })
  // Texto estável: a lista nova a cada tecla não refaz a prévia à toa.
  const allowed = JSON.stringify(permissions)

  useEffect(() => {
    if (!html.trim()) {
      setState({ path: null, error: null })
      return undefined
    }
    let current = true
    const page = { html, permissions: JSON.parse(allowed) as PluginSourceCode['permissions'] }
    const timer = setTimeout(() => {
      createPreview(page).then(
        (path) => current && setState({ path, error: null }),
        (err: unknown) => current && setState((s) => ({ ...s, error: pluginErrorText(err) }))
      )
    }, DEBOUNCE_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [html, allowed])

  return state
}
