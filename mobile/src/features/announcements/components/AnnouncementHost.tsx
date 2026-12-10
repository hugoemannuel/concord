import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { useAppUpdateStore } from '../../appUpdate/store/appUpdateStore'
import { canShowAnnouncement } from '../lib/canShowAnnouncement'
import { nextAnnouncement } from '../lib/nextAnnouncement'
import { ANNOUNCEMENTS } from '../lib/registry'
import { markAnnouncementSeen, readSeenAnnouncements } from '../lib/seenAnnouncements'

/** Mostra, um por vez, os anúncios que este aparelho ainda não viu (ADR 0092). Montado no layout logado. */
export function AnnouncementHost() {
  const router = useRouter()
  const status = useAppUpdateStore((s) => s.status)
  const hasOffer = useAppUpdateStore((s) => s.offer !== null)
  const [seen, setSeen] = useState<string[] | null>(null)

  useEffect(() => {
    let alive = true
    void readSeenAnnouncements().then((ids) => alive && setSeen(ids))
    return () => {
      alive = false
    }
  }, [])

  const announcement = seen ? nextAnnouncement(ANNOUNCEMENTS, seen) : null
  if (!announcement || !canShowAnnouncement(status, hasOffer)) return null

  const done = (): void => {
    void markAnnouncementSeen(announcement.id)
    setSeen((s) => [...(s ?? []), announcement.id])
  }
  const { Content } = announcement
  return (
    <Content
      onClose={done}
      onOpen={(route) => {
        done()
        router.push(route as never)
      }}
    />
  )
}
