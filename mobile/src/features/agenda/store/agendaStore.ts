// Cópia do desktop (frontend/src/renderer/src/features/agenda/store/agendaStore.ts).
import { create } from 'zustand'
import { listReminders, listScheduled, type MessageReminder, type ScheduledMessage } from '../api/agenda'

/**
 * As mensagens agendadas e os lembretes da conta aberta (ADR 0116). O servidor
 * avisa quando algo muda (`agenda:*`) e a lista é recarregada inteira.
 */
interface AgendaState {
  scheduled: ScheduledMessage[]
  reminders: MessageReminder[]
  /** As duas listas já chegaram uma vez. */
  loaded: boolean
  failed: boolean
  load: () => Promise<void>
  loadScheduled: () => Promise<void>
  loadReminders: () => Promise<void>
  handleWsEvent: (event: { type: string }) => void
  reset: () => void
}

// Sair da conta no meio de uma busca: a resposta atrasada não entra na próxima.
let session = 0

export const useAgendaStore = create<AgendaState>()((set, get) => ({
  scheduled: [],
  reminders: [],
  loaded: false,
  failed: false,

  load: async () => {
    const current = session
    try {
      await Promise.all([get().loadScheduled(), get().loadReminders()])
      if (current === session) set({ loaded: true, failed: false })
    } catch {
      if (current === session) set({ failed: true })
    }
  },

  loadScheduled: async () => {
    const current = session
    const scheduled = await listScheduled()
    if (current === session) set({ scheduled })
  },

  loadReminders: async () => {
    const current = session
    const reminders = await listReminders()
    if (current === session) set({ reminders })
  },

  // Uma recarga que falha não estraga a lista: a próxima conexão busca de novo.
  handleWsEvent: (event) => {
    if (event.type === 'agenda:scheduled') get().loadScheduled().catch(() => undefined)
    if (event.type === 'agenda:reminders') get().loadReminders().catch(() => undefined)
  },

  reset: () => {
    session++
    set({ scheduled: [], reminders: [], loaded: false, failed: false })
  }
}))
