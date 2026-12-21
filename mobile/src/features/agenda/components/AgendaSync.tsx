import { useAgendaLive } from '../hooks/useAgendaLive'

/** Mantém lembretes e agendadas em dia e mostra os avisos (a tela só existe logado). Não desenha nada. */
export function AgendaSync() {
  useAgendaLive()
  return null
}
