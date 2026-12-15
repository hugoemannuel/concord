import { useToastStore } from '../../../shared/store/toastStore'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { PALPITE_UPDATE, type Palpite } from '../api/palpites'
import { OPENED_ACTION, OPENED_TOAST_MS, openedMessage } from '../lib/aviso'
import { usePalpitesStore } from './palpitesStore'

/**
 * Palpite recém-aberto na call vira um toast com "Ver palpite", que abre o
 * painel daquela live (lib/aviso.ts decide quem vê). Roda antes de o store
 * guardar o palpite do evento: "novo" é o que ainda não está na lista.
 */
export function announceOpened(e: Pick<WsEvent, 'type' | 'payload'>): void {
  if (e.type !== PALPITE_UPDATE) return
  const p = (e.payload as { palpite?: Palpite } | null)?.palpite
  if (!p) return
  const palpites = usePalpitesStore.getState()
  const call = useCallStore.getState()
  const message = openedMessage(p, {
    known: palpites.byCall[p.call_id] ?? [],
    myId: useAuthStore.getState().user?.id,
    callId: call.callId,
    panelFor: palpites.panelFor,
    nameOf: (id) => call.participants?.find((u) => u.id === id)?.display_name || 'Alguém'
  })
  if (!message) return
  useToastStore.getState().addToast(message, 'info', OPENED_TOAST_MS, {
    label: OPENED_ACTION,
    run: () => usePalpitesStore.getState().showPanel(p.call_id, p.sharer_id)
  })
}
