import Modal from '../../../shared/ui/Modal'
import Spinner from '../../../shared/ui/Spinner'
import { useServerCard } from '../hooks/useServerCard'
import { useServerCardStore } from '../store/serverCardStore'
import { visibleLook } from '../lib/visibleLook'
import ServerCardView, { LockedServerCard } from './ServerCardView'
import JoinRequestAction from '../../joinrequests/components/JoinRequestAction'
import ReportServerLookButton from '../../reports/components/ReportServerLookButton'

function CardContent({ serverId }: { serverId: string }): React.JSX.Element {
  const state = useServerCard(serverId)
  const listed = useServerCardStore((s) => s.listed)
  const close = useServerCardStore((s) => s.close)
  if (state.status === 'loading') {
    return (
      <div className="flex h-48 items-center justify-center" role="status" aria-label="Carregando o cartão do servidor">
        <Spinner className="h-6 w-6" />
      </div>
    )
  }
  // Erro de rede também não revela nada.
  if (state.status !== 'ready') return <LockedServerCard />
  const look = visibleLook(state.card, listed)
  // Servidor do rank: quem está fora pode pedir para entrar (#783).
  return (
    <div className="flex flex-col gap-3">
      <ServerCardView card={state.card} />
      <JoinRequestAction serverId={serverId} serverName={state.card.name ?? 'o servidor'} />
      {look && <ReportServerLookButton serverId={serverId} {...look} onOpen={close} />}
    </div>
  )
}

/** O cartão do servidor aberto pela tag ou pelo menu do servidor. Montado uma vez, no App. */
export default function ServerCardHost(): React.JSX.Element | null {
  const serverId = useServerCardStore((s) => s.serverId)
  const close = useServerCardStore((s) => s.close)
  if (!serverId) return null
  return (
    <Modal open title="Perfil do servidor" onClose={close}>
      <CardContent key={serverId} serverId={serverId} />
    </Modal>
  )
}
