import { useEffect, useState } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { getForumSettings, type ForumSettings } from '../api/forum'

/** Etiquetas, diretrizes e ordem padrão do fórum (null enquanto carrega ou se falhar; `loaded` diz qual dos dois); acompanha o que muda no desktop. */
export function useForumSettings(channelId: string): { settings: ForumSettings | null; loaded: boolean } {
  const [settings, setSettings] = useState<ForumSettings | null>(null)
  const [loaded, setLoaded] = useState(false)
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
  }, [channelId])
  return { settings, loaded }
}
