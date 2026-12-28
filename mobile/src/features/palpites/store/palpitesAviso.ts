// Porte do desktop (frontend/src/renderer/src/features/palpites/store/palpitesAviso.ts).
import type { WsEvent } from '../../../shared/api/ws'
import { showToastAction } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useParticipantsStore } from '../../call/store/participantsStore'
import { PALPITE_UPDATE, type Palpite } from '../api/palpites'
import { OPENED_ACTION, openedMessage } from '../lib/aviso'
import { usePalpitesStore } from './palpitesStore'

/** Nome de quem está na chamada ("Alguém" se não está mais). */
export function nameInCall(id: string): string {
  return useParticipantsStore.getState().people.find((u) => u.id === id)?.display_name || 'Alguém'
}

/**
 * Palpite recém-aberto na chamada vira um aviso com "Ver palpite", que abre o painel daquela live
 * (lib/aviso.ts decide quem vê). Roda antes de o store guardar o palpite do evento: "novo" é o que ainda não
 * está na lista.
 */
export function announceOpened(e: Pick<WsEvent, 'type' | 'payload'>): void {
  if (e.type !== PALPITE_UPDATE) return
  const p = (e.payload as { palpite?: Palpite } | null)?.palpite
  if (!p) return
  const palpites = usePalpitesStore.getState()
  const message = openedMessage(p, {
    known: palpites.byCall[p.call_id] ?? [],
    myId: useAuthStore.getState().user?.id,
    callId: useCallSessionStore.getState().callId,
    panelFor: palpites.panelFor,
    nameOf: nameInCall
  })
  if (!message) return
  showToastAction(message, { label: OPENED_ACTION, run: () => usePalpitesStore.getState().showPanel(p.call_id, p.sharer_id) })
}
