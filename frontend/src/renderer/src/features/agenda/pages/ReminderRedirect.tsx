import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useSearchStore } from '../../chat/store/searchStore'
import { favoriteDestination } from '../../messageFavorites/lib/favoriteTarget'
import { seeReminders, type MessageReminder } from '../api/agenda'
import { REMINDERS_PATH } from '../lib/alerts'
import { useAgendaStore } from '../store/agendaStore'

/** A sala da mensagem do lembrete; null = apagada, sem acesso ou lembrete que não existe. */
export function reminderDestination(
  reminder: MessageReminder | undefined
): (ReturnType<typeof favoriteDestination> & { messageId: string }) | null {
  if (!reminder?.message || reminder.state !== 'ok') return null
  const { message, origin } = reminder
  const dest = favoriteDestination({ message_id: message.id, favorited_at: '', message, origin })
  return dest && { ...dest, messageId: message.id }
}

/** Abre a mensagem do lembrete e dá o aviso por visto; sem ela, a lista (que diz o que houve). */
export function openReminder(
  reminder: MessageReminder | undefined,
  navigate: (path: string, options: { replace: true }) => unknown
): void {
  const dest = reminderDestination(reminder)
  if (!reminder || !dest) {
    void navigate(REMINDERS_PATH, { replace: true })
    return
  }
  seeReminders([reminder.id]).catch(() => undefined)
  void navigate(dest.path, { replace: true })
  useSearchStore.getState().requestJump(dest.room, dest.messageId)
}

/** /lembrete/:id, o endereço dos avisos de lembrete. */
export default function ReminderRedirect(): null {
  const { id } = useParams()
  const navigate = useNavigate()
  const ready = useAgendaStore((s) => s.loaded || s.failed)

  useEffect(() => {
    if (ready) openReminder(useAgendaStore.getState().reminders.find((r) => r.id === id), navigate)
  }, [ready, id, navigate])

  return null
}
