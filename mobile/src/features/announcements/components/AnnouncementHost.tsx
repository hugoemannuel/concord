import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { useAppUpdateStore } from '../../appUpdate/store/appUpdateStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useApoioStore } from '../../apoio/store/apoioStore'
import { useAnnouncementContext } from '../hooks/useAnnouncementContext'
import { useAvisosSync } from '../hooks/useAvisosSync'
import { useKeyboardVisible } from '../hooks/useKeyboardVisible'
import { useScreenTaken } from '../hooks/useScreenTaken'
import { avisoSeenId, nextAviso } from '../lib/avisos'
import { canShowAnnouncement } from '../lib/canShowAnnouncement'
import { NameVoteFirstTime } from '../../namevote/components/NameVoteHost'
import { nextAnnouncement, seenIdOf } from '../lib/nextAnnouncement'
import { ANNOUNCEMENTS } from '../lib/registry'
import { markAnnouncementSeen, readSeenAnnouncements } from '../lib/seenAnnouncements'
import { useAvisosStore } from '../store/avisosStore'
import { AvisoAnnouncement } from './AvisoAnnouncement'

/** Ids vistos neste aparelho; null enquanto lê. */
function useSeen(): [string[] | null, (id: string) => void] {
  const [seen, setSeen] = useState<string[] | null>(null)
  useEffect(() => {
    let alive = true
    void readSeenAnnouncements().then((ids) => alive && setSeen(ids))
    return () => {
      alive = false
    }
  }, [])
  const mark = (id: string): void => {
    void markAnnouncementSeen(id)
    setSeen((s) => [...(s ?? []), id])
  }
  return [seen, mark]
}

/**
 * Mostra, um por vez, o que este aparelho ainda não viu: primeiro os avisos enviados pelo time
 * (ADR 0093), depois os anúncios que vêm no app (ADR 0092). Montado no layout logado.
 */
export function AnnouncementHost() {
  useAvisosSync()
  const router = useRouter()
  const typing = useKeyboardVisible()
  const free = useAppUpdateStore((s) => canShowAnnouncement(s.status, s.offer !== null))
  const avisos = useAvisosStore((s) => s.list)
  const [seen, mark] = useSeen()
  const account = useAuthStore((s) => s.user)
  const context = useAnnouncementContext(account?.created_at)
  const taken = useScreenTaken()
  // No celular as duas folhas ficariam uma por cima da outra.
  const supporting = useApoioStore((s) => s.open)
  if (!seen || !free || taken || supporting) return null

  const handlers = (id: string) => ({
    onClose: () => mark(id),
    onOpen: (route: string) => {
      mark(id)
      router.push(route as never)
    }
  })

  const aviso = nextAviso(avisos, seen, new Date())
  if (aviso) return typing ? null : <AvisoAnnouncement key={aviso.id} aviso={aviso} {...handlers(avisoSeenId(aviso.id))} />

  // A sessão abre antes de a conta chegar (/users/me): até lá não dá para saber o que é novidade para a pessoa.
  if (!account) return null
  const announcement = nextAnnouncement(ANNOUNCEMENTS, seen, context)
  if (!announcement) return typing ? null : <NameVoteFirstTime seen={seen} />
  const { Content } = announcement
  return <Content {...handlers(seenIdOf(announcement, account.id))} />
}
