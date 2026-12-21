import { useNavigate } from 'react-router-dom'
import { FavoritesNavButton } from '../../friends/components/FriendsSidebarSections'
import { alertsPath, pendingAlerts } from '../lib/alerts'
import { useAgendaStore } from '../store/agendaStore'

/** O atalho Favoritas com os avisos que faltam ver; com avisos, abre a aba deles. */
export default function AgendaNavButton({ pathname }: { pathname: string }): React.JSX.Element {
  const navigate = useNavigate()
  const scheduled = useAgendaStore((s) => s.scheduled)
  const reminders = useAgendaStore((s) => s.reminders)
  return (
    <FavoritesNavButton
      pathname={pathname}
      alerts={pendingAlerts({ scheduled, reminders })}
      onOpen={() => void navigate(alertsPath({ scheduled, reminders }))}
    />
  )
}
