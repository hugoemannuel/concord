import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import {
  createScheduled,
  deleteReminder,
  deleteScheduled,
  moveReminder,
  sendScheduledNow,
  setReminder,
  updateScheduled,
  type NewScheduledMessage
} from '../api/agenda'
import { reminderErrorText, scheduleErrorText } from '../lib/agendaText'
import { whenLabel } from '../lib/quickTimes'
import { useAgendaStore } from '../store/agendaStore'

/** Faz a ação, avisa e recarrega a lista; devolve se deu certo. */
function useRunner(errorText: (err: unknown, fallback: string) => string, reload: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const run = async (action: () => Promise<unknown>, fallback: string, done?: string): Promise<boolean> => {
    setBusy(true)
    try {
      await action()
      if (done) showToast(done)
      return true
    } catch (err) {
      showToast(errorText(err, fallback), 'error')
      return false
    } finally {
      setBusy(false)
      reload().catch(() => undefined)
    }
  }
  return { busy, run }
}

export function useScheduledActions() {
  const { busy, run } = useRunner(scheduleErrorText, () => useAgendaStore.getState().loadScheduled())
  const label = (at: Date): string => whenLabel(at, new Date())
  return {
    busy,
    create: (input: Omit<NewScheduledMessage, 'send_at'>, at: Date) =>
      run(() => createScheduled({ ...input, send_at: at.toISOString() }), 'Não foi possível agendar a mensagem.', `Mensagem agendada para ${label(at)}.`),
    edit: (id: string, content: string) => run(() => updateScheduled(id, { content: content.trim() }), 'Não foi possível salvar o texto.'),
    reschedule: (id: string, at: Date) => run(() => updateScheduled(id, { send_at: at.toISOString() }), 'Não foi possível mudar o horário.', `Vai sair ${label(at)}.`),
    sendNow: (id: string) => run(() => sendScheduledNow(id), 'Não foi possível enviar agora.', 'Mensagem enviada.'),
    remove: (id: string) => run(() => deleteScheduled(id), 'Não foi possível apagar a mensagem agendada.')
  }
}

export function useReminderActions() {
  const { busy, run } = useRunner(reminderErrorText, () => useAgendaStore.getState().loadReminders())
  const done = (at: Date): string => `Vamos te lembrar ${whenLabel(at, new Date())}.`
  return {
    busy,
    remind: (messageId: string, at: Date) => run(() => setReminder(messageId, at.toISOString()), 'Não foi possível marcar o lembrete.', done(at)),
    move: (id: string, at: Date) => run(() => moveReminder(id, at.toISOString()), 'Não foi possível mudar o lembrete.', done(at)),
    remove: (id: string) => run(() => deleteReminder(id), 'Não foi possível apagar o lembrete.')
  }
}
