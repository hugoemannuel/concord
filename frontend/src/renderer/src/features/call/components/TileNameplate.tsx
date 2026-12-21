import type { CallUserInfo } from '../store/callStore'
import VoiceStateIcons from './VoiceStateIcons'
import StyledName from '../../profile/components/StyledName'
import ConnectionQualityBars from './ConnectionQualityBars'
import CallActivityBadge from './CallActivityBadge'
import { VolumeOffIcon } from '../../../shared/ui/icons'
import { useCallMemberPaint } from '../../servers/hooks/useServerNames'
import { isMaestroIdentity, T18 } from '../../music/lib/music'

/** Etiqueta com o nome e o estado de voz no canto inferior esquerdo do tile. */
export default function TileNameplate({
  user,
  isScreen,
  locallyMuted,
  voice
}: {
  user: CallUserInfo
  isScreen: boolean
  /** Silenciado por você (só você não ouve). */
  locallyMuted: boolean
  voice: {
    muted: boolean
    deafened: boolean
    serverMuted: boolean
    serverDeafened: boolean
  }
}): React.JSX.Element {
  const maestro = isMaestroIdentity(user.id)
  const paint = useCallMemberPaint(user.id)
  return (
    <div className="on-media absolute bottom-2 left-2 z-10 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-md bg-black/65 px-2 py-1 backdrop-blur-sm">
      {locallyMuted && (
        <span title="Silenciado por você" className="text-secondary">
          <VolumeOffIcon className="h-3 w-3" />
        </span>
      )}
      <VoiceStateIcons {...voice} className="h-3 w-3" />
      <span
        style={paint && { color: paint.onDark }}
        className="truncate text-ds-xs font-semibold text-strong"
      >
        <StyledName
          name={user.display_name}
          userId={user.id}
          style={user.name_style}
          rolePaint={paint}
        />
      </span>
      {!isScreen && <CallActivityBadge userId={user.id} className="h-3.5 w-3.5" />}
      {maestro && (
        <span className="rounded bg-brand/30 px-1 text-ds-xxs font-bold uppercase text-strong">
          {T18.tag}
        </span>
      )}
      {!isScreen && !maestro && (
        <ConnectionQualityBars userId={user.id} name={user.display_name} className="h-3 w-3" />
      )}
    </div>
  )
}
