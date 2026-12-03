import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { chipActive } from '../lib/palpites'
import { usePalpitesStore } from '../store/palpitesStore'

export interface PalpiteChipState {
  /** Há call e a pessoa vê os palpites (senão, o chip some). */
  visible: boolean
  /** Palpite aberto ou travado nessa live: o chip fica à vista e em destaque. */
  active: boolean
  expanded: boolean
  toggle: () => void
}

/**
 * Estado do chip "Palpite" de uma live. Abrir o painel também põe a live em
 * foco (é no palco em foco que o painel mora): a minha, direto; a dos outros,
 * pelo "assistir" da call, que já foca.
 */
export function usePalpiteChip(sharerId: string): PalpiteChipState {
  const callId = useCallStore((s) => s.callId)
  const meId = useAuthStore((s) => s.user?.id)
  const active = usePalpitesStore((s) => (callId ? chipActive(s.byCall[callId], sharerId) : false))
  const expanded = usePalpitesStore((s) => s.panelFor === sharerId)
  const visible = usePalpitesStore((s) => s.enabled) && Boolean(callId)

  const toggle = (): void => {
    if (!visible || !callId) return
    usePalpitesStore.getState().togglePanel(callId, sharerId)
    if (!usePalpitesStore.getState().panelFor) return
    const call = useCallStore.getState()
    if (sharerId === meId) call.setFocusedScreenUser(sharerId)
    else call.watchScreen(sharerId)
  }

  return { visible, active, expanded, toggle }
}
