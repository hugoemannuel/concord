import type { ReactNode } from 'react'
import type { Announcement } from '../lib/types'

interface ViewProps {
  announcement: Announcement | null
  fallback?: ReactNode
  onClose(): void
  onOpen(path: string): void
}

/** O anúncio pendente ou, sem nenhum, o que vinha antes (ex.: a votação do nome). */
function AnnouncementGateView({ announcement, fallback = null, onClose, onOpen }: ViewProps): React.JSX.Element {
  if (!announcement) return <>{fallback}</>
  const { Content } = announcement
  return <Content onClose={onClose} onOpen={onOpen} />
}

export default AnnouncementGateView
