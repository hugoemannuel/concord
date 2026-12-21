import type { ReactNode } from 'react'
import GroupIcon from '../../friends/components/GroupIcon'
import { useCallStore } from '../store/callStore'
import { formatDuration, useElapsed } from '../lib/callUtils'
import useSpeaking from '../hooks/useSpeaking'
import { useCallGroup, useGroupCall } from '../hooks/useGroupCall'
import CallBarFrame from './CallBarFrame'
import DirectCallFrame from './DirectCallFrame'
import GroupRingButton from './GroupRingButton'

/** A chamada do grupo por cima do chat dele. */
function GroupCallView({ children }: { children?: ReactNode }): React.JSX.Element | null {
  const group = useCallGroup()
  const call = useGroupCall(group?.conv.id ?? null)
  const alone = useCallStore((s) => s.participants.length === 0)
  const elapsed = useElapsed(useCallStore((s) => s.startedAt))
  const speaking = useSpeaking()

  if (!group) return <>{children}</>
  const ringing = alone && (call?.ringing.length ?? 0) > 0
  const statusLabel = ringing ? 'Chamando…' : formatDuration(elapsed)
  return (
    <DirectCallFrame
      connected={!alone}
      statusLabel={statusLabel}
      speaking={speaking}
      tools={<GroupRingButton members={group.conv.members} call={call} />}
      bar={
        <CallBarFrame
          statusLabel={statusLabel}
          lead={<GroupIcon id={group.conv.id} iconUrl={group.conv.icon_url} />}
          title={group.title}
        />
      }
    >
      {children}
    </DirectCallFrame>
  )
}

export default GroupCallView
