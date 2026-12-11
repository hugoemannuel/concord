import { useEffect, useState } from 'react'
import { markAnnouncementSeen, onSeenElsewhere, readSeenAnnouncements } from '../lib/seenAnnouncements'

/** Os ids vistos neste aparelho (as outras abas inclusive) e como marcar mais um. */
export function useSeenAnnouncements(): [string[], (id: string) => void] {
  const [seen, setSeen] = useState(readSeenAnnouncements)
  useEffect(() => onSeenElsewhere(window, setSeen), [])
  const mark = (id: string): void => {
    markAnnouncementSeen(id)
    setSeen((s) => [...s, id])
  }
  return [seen, mark]
}
