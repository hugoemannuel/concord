import { useAgendaSync } from '../hooks/useAgendaSync'
import ReminderDialog from './ReminderDialog'

/** A agenda no app inteiro: a lista em dia, os avisos e a janela do lembrete. */
export default function AgendaHost(): React.JSX.Element {
  useAgendaSync()
  return <ReminderDialog />
}
