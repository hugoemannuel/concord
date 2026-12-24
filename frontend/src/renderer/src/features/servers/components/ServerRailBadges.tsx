import { UserPlusIcon, VolumeIcon } from '../../../shared/ui/icons'
import { pendingLabel } from '../../joinrequests/lib/pendingLabel'
import { badgeText, voiceBadgeLabel } from '../lib/serverRailBadge'
import type { ServerRailView } from '../lib/serverRailView'

/** Selos de um servidor (ou pasta fechada) na barra: não lidas, voz e pedidos de entrada. */
function ServerRailBadges({ view }: { view: ServerRailView }): React.JSX.Element {
  const voiceLabel = voiceBadgeLabel(view.voice === 'mine')
  return (
    <>
      {view.badge > 0 && (
        <span className="absolute -bottom-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-ds-xxs font-bold text-white shadow-md">
          {badgeText(view.badge)}
        </span>
      )}
      {view.voice && (
        <span
          aria-label={voiceLabel}
          className={`absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-[3px] border-[var(--bg-app)] shadow-md ${
            view.voice === 'mine' ? 'bg-success text-white' : 'bg-accent text-success'
          }`}
        >
          <VolumeIcon className="h-3 w-3" />
        </span>
      )}
      {view.requests > 0 && (
        <span
          role="img"
          aria-label={pendingLabel(view.requests)}
          title={pendingLabel(view.requests)}
          className="absolute -bottom-1 -left-1.5 flex h-4 items-center justify-center gap-0.5 rounded-full bg-danger px-1 text-ds-xxs font-bold text-white shadow-md"
        >
          <UserPlusIcon className="h-3 w-3" />
          {badgeText(view.requests)}
        </span>
      )}
    </>
  )
}

export default ServerRailBadges
