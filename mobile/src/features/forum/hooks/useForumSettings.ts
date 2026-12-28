import { useCallback, useEffect, useState } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { getForumSettings, type ForumSettings } from '../api/forum'

export interface LoadedForumSettings {
  /** null enquanto carrega ou se falhar; `loaded` diz qual dos dois. */
  settings: ForumSettings | null
  loaded: boolean
  retry: () => void
}

/** Etiquetas, diretrizes e ordem padrão do fórum, lidas ao abrir; acompanha o que outra pessoa muda. */
export function useForumSettings(channelId: string): LoadedForumSettings {
  const [settings, setSettings] = useState<ForumSettings | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let open = true
    const keep = (next: ForumSettings | undefined): void => {
      if (open && next?.channel_id === channelId) setSettings(next)
    }
    setSettings(null)
    setLoaded(false)
    getForumSettings(channelId)
      .then(keep, () => {})
      .finally(() => open && setLoaded(true))
    const off = onWsEvent((event) => {
      if (event.type === 'forum:update') keep((event.payload as { settings?: ForumSettings } | null)?.settings)
    })
    return () => {
      open = false
      off()
    }
  }, [channelId, attempt])
  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { settings, loaded, retry }
}
