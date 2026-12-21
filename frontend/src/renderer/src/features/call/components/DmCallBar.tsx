import type { CallUserInfo } from '../store/callStore'
import { useDirectCallNicknames } from '../../servers/hooks/useServerNames'
import { withServerNames } from '../../servers/lib/serverNames'
import StyledName from '../../profile/components/StyledName'
// Avatar de quem está na chamada: o GIF segue a regra da call (ver CallAvatar).
import Avatar from './CallAvatar'
import CallBarFrame from './CallBarFrame'

/** A barrinha da DM: a pessoa com quem estou falando. */
export default function DmCallBar({
  peer,
  speaking,
  statusLabel
}: {
  peer: CallUserInfo
  speaking: boolean
  /** Duração da chamada ou "Chamando...". */
  statusLabel: string
}): React.JSX.Element {
  const [shown] = withServerNames([peer], useDirectCallNicknames())
  return (
    <CallBarFrame
      statusLabel={statusLabel}
      lead={
        <Avatar
          userId={peer.id}
          name={shown.display_name}
          avatarUrl={peer.avatar_url}
          decorationUrl={peer.avatar_decoration_url}
          size={32}
          animate="always"
          speaking={speaking}
          className={`rounded-full transition-shadow ${speaking ? 'ring-2 ring-success' : ''}`}
        />
      }
      title={<StyledName name={shown.display_name} userId={peer.id} style={shown.name_style} />}
    />
  )
}
