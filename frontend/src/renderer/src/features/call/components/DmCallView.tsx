import { useCallStore } from '../store/callStore'
import { formatDuration, useElapsed } from '../lib/callUtils'
import useSpeaking from '../hooks/useSpeaking'
import DirectCallFrame from './DirectCallFrame'
import DmCallBar from './DmCallBar'

/** A chamada da DM por cima do chat dela. */
function DmCallView({ children }: { children?: React.ReactNode }): React.JSX.Element | null {
  const type = useCallStore((s) => s.type)
  const connected = useCallStore((s) => s.status === 'active')
  const peer = useCallStore((s) => s.participants[0])
  const startedAt = useCallStore((s) => s.startedAt)
  const elapsed = useElapsed(type === 'dm' && connected ? startedAt : null)
  const speaking = useSpeaking()

  if (type !== 'dm' || !peer) return null
  const statusLabel = connected ? formatDuration(elapsed) : 'Chamando...'
  return (
    <DirectCallFrame
      connected={connected}
      statusLabel={statusLabel}
      speaking={speaking}
      bar={<DmCallBar peer={peer} speaking={speaking.has(peer.id)} statusLabel={statusLabel} />}
    >
      {children}
    </DirectCallFrame>
  )
}

export default DmCallView
