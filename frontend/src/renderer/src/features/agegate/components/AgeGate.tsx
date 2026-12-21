import type { GateView } from '../lib/ageGate'
import AgeGateScreen from './AgeGateScreen'

/** O canal, ou o aviso de idade no lugar dele (ver useChannelGate). */
function AgeGate({
  serverId,
  view,
  children
}: {
  serverId: string
  view: GateView
  children: React.ReactNode
}): React.JSX.Element {
  if (view === 'open') return <>{children}</>
  return <AgeGateScreen serverId={serverId} view={view} />
}

export default AgeGate
