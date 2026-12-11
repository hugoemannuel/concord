import { useState, type ReactNode } from 'react'
import { router } from '../../../app/router'
import { useAnnouncementContext } from '../hooks/useAnnouncementContext'
import { nextAnnouncement } from '../lib/nextAnnouncement'
import { markAnnouncementSeen, readSeenAnnouncements } from '../lib/seenAnnouncements'
import { ANNOUNCEMENTS } from '../lib/registry'
import AnnouncementGateView from './AnnouncementGateView'

/** Mostra, um por vez, os anúncios que este aparelho ainda não viu (ADR 0092). */
function AnnouncementGate({ fallback }: { fallback?: ReactNode }): React.JSX.Element {
  const [seen, setSeen] = useState(readSeenAnnouncements)
  const announcement = nextAnnouncement(ANNOUNCEMENTS, seen, useAnnouncementContext())
  const done = (): void => {
    if (!announcement) return
    markAnnouncementSeen(announcement.id)
    setSeen((s) => [...s, announcement.id])
  }
  return (
    <AnnouncementGateView
      announcement={announcement}
      fallback={fallback}
      onClose={done}
      onOpen={(path) => {
        done()
        void router.navigate(path)
      }}
    />
  )
}

export default AnnouncementGate
