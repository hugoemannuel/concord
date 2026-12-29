import { useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { useScreenTaken } from '../../announcements/hooks/useScreenTaken'
import { canShowAnnouncement } from '../../announcements/lib/canShowAnnouncement'
import { useAppUpdateStore } from '../../appUpdate/store/appUpdateStore'
import { useWhatsNew } from '../hooks/useWhatsNew'
import { WhatsNewSheet } from './WhatsNewSheet'

/**
 * Depois de atualizar o app, mostra as novidades uma vez; `children` (os anúncios) só entram depois de saber que não
 * há novidades para mostrar, para nunca abrir dois avisos um sobre o outro.
 */
export function WhatsNewGate({ children }: { children?: ReactNode }) {
  const router = useRouter()
  const { view, markSeen } = useWhatsNew()
  const updateFree = useAppUpdateStore((s) => canShowAnnouncement(s.status, s.offer !== null))
  const taken = useScreenTaken()
  if (!view) return null
  if (view.kind === 'none') return children
  if (!updateFree || taken) return null
  return (
    <WhatsNewSheet
      groups={view.groups}
      onClose={() => markSeen(view.current)}
      onSeeAll={() => {
        markSeen(view.current)
        router.push('/novidades')
      }}
    />
  )
}
