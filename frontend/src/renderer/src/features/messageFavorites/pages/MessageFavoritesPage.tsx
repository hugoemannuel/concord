import { useNavigate, useParams } from 'react-router-dom'
import RemindersPanel from '../../agenda/components/RemindersPanel'
import ScheduledPanel from '../../agenda/components/ScheduledPanel'
import { StarIcon } from '../../../shared/ui/icons'
import { TabBar } from '../../../shared/ui/TabBar'
import FavoritesPanel from '../components/FavoritesPanel'
import { useMessageFavoritesStore } from '../store/messageFavoritesStore'

const TABS = [
  { id: 'favoritas', label: 'Favoritas', path: '/favoritas', Panel: FavoritesPanel },
  { id: 'lembretes', label: 'Lembretes', path: '/favoritas/lembretes', Panel: RemindersPanel },
  { id: 'agendadas', label: 'Agendadas', path: '/favoritas/agendadas', Panel: ScheduledPanel }
]

const PANEL_ID = 'favoritas-painel'
const tabId = (id: string): string => `favoritas-aba-${id}`

/** A aba do endereço; desconhecida ou nenhuma, as favoritas. */
const tabOf = (id: string | undefined): (typeof TABS)[number] => TABS.find((t) => t.id === id) ?? TABS[0]

/** Quantas favoritas (nada enquanto a lista não chega ou está vazia). */
function FavoritesCount(): React.JSX.Element | null {
  const count = useMessageFavoritesStore((s) => s.items?.length)
  if (!count) return null
  return (
    <span className="rounded bg-fg/10 px-1.5 py-0.5 text-ds-xs font-medium text-secondary">{count}</span>
  )
}

/** O que a pessoa guardou para depois: favoritas, lembretes e mensagens agendadas. */
export default function MessageFavoritesPage(): React.JSX.Element {
  const navigate = useNavigate()
  const { aba } = useParams()
  const tab = tabOf(aba)
  const { Panel } = tab
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary text-strong backdrop-blur-2xl">
      <header className="flex h-14 shrink-0 items-center gap-3 px-4">
        <StarIcon size={20} className="text-warning" />
        <h1 className="text-ds-md font-semibold">Favoritas</h1>
        {tab.id === 'favoritas' && <FavoritesCount />}
      </header>
      <TabBar
        label="Favoritas, lembretes e agendadas"
        tabs={TABS}
        active={tab.id}
        onSelect={(id) => void navigate(tabOf(id).path, { replace: true })}
        panelId={PANEL_ID}
        tabId={tabId}
      />
      <main
        id={PANEL_ID}
        role="tabpanel"
        aria-labelledby={tabId(tab.id)}
        className="flex-1 overflow-y-auto p-3 sm:p-4"
      >
        <div className="mx-auto max-w-2xl">
          <Panel />
        </div>
      </main>
    </div>
  )
}
