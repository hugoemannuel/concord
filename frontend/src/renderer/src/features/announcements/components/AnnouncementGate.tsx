import type { ReactNode } from 'react'
import { router } from '../../../app/router'
import { useAuthStore } from '../../auth/store/authStore'
import { hasAccount } from '../../guests/lib/guestSession'
import { useGuestSessionStore } from '../../guests/store/guestSessionStore'
import { isWatching, useRetrospectivaStore } from '../../retrospectiva/store/retrospectivaStore'
import { useAnnouncementContext } from '../hooks/useAnnouncementContext'
import { useAvisosSync } from '../hooks/useAvisosSync'
import { useSeenAnnouncements } from '../hooks/useSeenAnnouncements'
import { useTyping } from '../hooks/useTyping'
import { avisoSeenId, nextAviso } from '../lib/avisos'
import { nextAnnouncement } from '../lib/nextAnnouncement'
import { ANNOUNCEMENTS } from '../lib/registry'
import { useAvisosStore } from '../store/avisosStore'
import AnnouncementGateView from './AnnouncementGateView'
import AvisoAnnouncement from './AvisoAnnouncement'

/**
 * Mostra, um por vez, o que este aparelho ainda não viu: primeiro os avisos
 * enviados pelo time (ADR 0093), depois os anúncios que vêm no app (ADR 0092).
 */
function PendingAnnouncement({ fallback }: { fallback?: ReactNode }): React.JSX.Element | null {
  const typing = useTyping()
  const watching = useRetrospectivaStore(isWatching)
  const accountLoaded = useAuthStore((s) => Boolean(s.user))
  const [seen, markSeen] = useSeenAnnouncements()
  const aviso = nextAviso(useAvisosStore((s) => s.list), seen, new Date())
  const announcement = nextAnnouncement(ANNOUNCEMENTS, seen, useAnnouncementContext())

  const handlers = (id: string | undefined): { onClose(): void; onOpen(path: string): void } => {
    const close = (): void => {
      if (id) markSeen(id)
    }
    return {
      onClose: close,
      onOpen: (path) => {
        close()
        void router.navigate(path)
      }
    }
  }

  // A retrospectiva ocupa a tela toda: o próximo espera ela fechar.
  if (watching) return null
  if (aviso) {
    // Chegou no meio de uma mensagem: espera a pessoa parar de digitar.
    return typing ? null : <AvisoAnnouncement key={aviso.id} aviso={aviso} {...handlers(avisoSeenId(aviso.id))} />
  }
  // Logo depois de entrar, a conta ainda está vindo do servidor: sem saber se ela
  // é nova, um anúncio que não é para ela piscaria na tela.
  if (!accountLoaded) return null
  return <AnnouncementGateView announcement={announcement} fallback={fallback} {...handlers(announcement?.id)} />
}

/**
 * Só para quem tem conta: o visitante está numa call isolada, e o botão de um
 * anúncio navegaria para fora dela (derrubando a pessoa).
 */
function AnnouncementGate({ fallback }: { fallback?: ReactNode }): React.JSX.Element {
  const accessToken = useAuthStore((s) => s.accessToken)
  const anonymous = useGuestSessionStore((s) => s.anonymous)
  const account = hasAccount(accessToken, anonymous)
  useAvisosSync(account)
  return account ? <PendingAnnouncement fallback={fallback} /> : <>{fallback}</>
}

export default AnnouncementGate
