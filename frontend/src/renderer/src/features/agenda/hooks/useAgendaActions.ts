import { useState } from 'react'
import { showToast, useToastStore } from '../../../shared/store/toastStore'
import {
  createScheduled,
  deleteReminder,
  deleteScheduled,
  moveReminder,
  sendScheduledNow,
  setReminder,
  updateScheduled
} from '../api/agenda'
import { reminderErrorText, scheduleErrorText } from '../lib/agendaText'
import { whenLabel } from '../lib/quickTimes'
import { scheduleRequest, type ScheduleDraft } from '../lib/scheduleDraft'
import { useAgendaStore } from '../store/agendaStore'

type ErrorText = (err: unknown, fallback: string) => string

interface Runner {
  busy: boolean
  /** Faz a ação e recarrega a lista; false = falhou (o aviso já saiu). */
  run: (action: () => Promise<unknown>, fallback: string, done?: string) => Promise<boolean>
}

function useRunner(errorText: ErrorText, reload: () => Promise<void>): Runner {
  const [busy, setBusy] = useState(false)
  const run: Runner['run'] = async (action, fallback, done) => {
    setBusy(true)
    try {
      await action()
      if (done) showToast.success(done)
      return true
    } catch (err) {
      showToast.error(errorText(err, fallback))
      return false
    } finally {
      setBusy(false)
      // Falhou também recarrega: a mensagem pode ter saído ou mudado em outro aparelho.
      reload().catch(() => undefined)
    }
  }
  return { busy, run }
}

export interface ScheduledActions {
  busy: boolean
  create: (draft: ScheduleDraft, at: Date, onView: () => void) => Promise<boolean>
  edit: (id: string, content: string) => Promise<boolean>
  reschedule: (id: string, at: Date) => Promise<boolean>
  sendNow: (id: string) => Promise<boolean>
  remove: (id: string) => Promise<boolean>
}

export function useScheduledActions(): ScheduledActions {
  const { busy, run } = useRunner(scheduleErrorText, () => useAgendaStore.getState().loadScheduled())
  return {
    busy,
    create: async (draft, at, onView) => {
      const ok = await run(
        () => createScheduled(scheduleRequest(draft, at)),
        'Não foi possível agendar a mensagem.'
      )
      if (ok) {
        useToastStore
          .getState()
          .addToast(`Mensagem agendada para ${whenLabel(at, new Date())}.`, 'success', 6000, {
            label: 'Ver agendadas',
            run: onView
          })
      }
      return ok
    },
    edit: (id, content) =>
      run(() => updateScheduled(id, { content: content.trim() }), 'Não foi possível salvar o texto.'),
    reschedule: (id, at) =>
      run(
        () => updateScheduled(id, { send_at: at.toISOString() }),
        'Não foi possível mudar o horário.',
        `Vai sair ${whenLabel(at, new Date())}.`
      ),
    sendNow: (id) => run(() => sendScheduledNow(id), 'Não foi possível enviar agora.', 'Mensagem enviada.'),
    remove: (id) => run(() => deleteScheduled(id), 'Não foi possível apagar a mensagem agendada.')
  }
}

export interface ReminderActions {
  busy: boolean
  /** Pede o lembrete da mensagem (ou muda o que ela já tem). */
  remind: (messageId: string, at: Date) => Promise<boolean>
  move: (id: string, at: Date) => Promise<boolean>
  remove: (id: string) => Promise<boolean>
}

export function useReminderActions(): ReminderActions {
  const { busy, run } = useRunner(reminderErrorText, () => useAgendaStore.getState().loadReminders())
  const done = (at: Date): string => `Vamos te lembrar ${whenLabel(at, new Date())}.`
  return {
    busy,
    remind: (messageId, at) =>
      run(() => setReminder(messageId, at.toISOString()), 'Não foi possível marcar o lembrete.', done(at)),
    move: (id, at) =>
      run(() => moveReminder(id, at.toISOString()), 'Não foi possível mudar o lembrete.', done(at)),
    remove: (id) => run(() => deleteReminder(id), 'Não foi possível apagar o lembrete.')
  }
}
