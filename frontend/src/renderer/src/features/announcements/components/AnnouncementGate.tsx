import { useState, type ReactNode } from 'react'
import { router } from '../../../app/router'
import { useAnnouncementContext } from '../hooks/useAnnouncementContext'
import { useAvisosSync } from '../hooks/useAvisosSync'
import { useTyping } from '../hooks/useTyping'
import { avisoSeenId, nextAviso } from '../lib/avisos'
import { nextAnnouncement } from '../lib/nextAnnouncement'
import { markAnnouncementSeen, readSeenAnnouncements } from '../lib/seenAnnouncements'
import { ANNOUNCEMENTS } from '../lib/registry'
import { useAvisosStore } from '../store/avisosStore'
import AnnouncementGateView from './AnnouncementGateView'
import AvisoAnnouncement from './AvisoAnnouncement'

/**
 * Mostra, um por vez, o que este aparelho ainda não viu: primeiro os avisos
 * enviados pelo time (ADR 0093), depois os anúncios que vêm no app (ADR 0092).
 */
function AnnouncementGate({ fallback }: { fallback?: ReactNode }): React.JSX.Element | null {
  useAvisosSync()
  const typing = useTyping()
  const [seen, setSeen] = useState(readSeenAnnouncements)
  const aviso = nextAviso(useAvisosStore((s) => s.list), seen, new Date())
  const announcement = nextAnnouncement(ANNOUNCEMENTS, seen, useAnnouncementContext())

  const done = (id: string): void => {
    markAnnouncementSeen(id)
    setSeen((s) => [...s, id])
  }
  const handlers = (id: string | undefined): { onClose(): void; onOpen(path: string): void } => {
    const close = (): void => {
      if (id) done(id)
    }
    return {
      onClose: close,
      onOpen: (path) => {
        close()
        void router.navigate(path)
      }
    }
  }

  if (aviso) {
    // Chegou no meio de uma mensagem: espera a pessoa parar de digitar.
    return typing ? null : <AvisoAnnouncement key={aviso.id} aviso={aviso} {...handlers(avisoSeenId(aviso.id))} />
  }
  return <AnnouncementGateView announcement={announcement} fallback={fallback} {...handlers(announcement?.id)} />
}

export default AnnouncementGate
