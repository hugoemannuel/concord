import { useServerStore } from '../store/serverStore'
import ServerConductRecords from '../../conduta/components/ServerConductRecords'
import BanList from './BanList'

/** Configurações › Banimentos: quem está banido e os registros de má conduta do servidor. */
function BansSection(): React.JSX.Element {
  const serverId = useServerStore((s) => s.currentServer?.id)
  if (!serverId) return <p className="text-ds-sm text-muted">Abra um servidor primeiro.</p>
  return (
    <div className="flex flex-col gap-8">
      <BanList serverId={serverId} />
      <ServerConductRecords serverId={serverId} />
    </div>
  )
}

export default BansSection
