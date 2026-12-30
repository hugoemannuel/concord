import { badgeText } from '../lib/serverRailBadge'
import { railDmLabel } from '../lib/railDms'
import RailVoiceBadge from './RailVoiceBadge'
import { RailIndicator } from './ServerRailButtons'

interface RailDmItemProps {
  /** Nome da pessoa (ou do grupo) que mandou. */
  name: string
  unread: number
  /** É a chamada privada em que estou agora. */
  inCall?: boolean
  onOpen: () => void
  /** O avatar (DM) ou o ícone do grupo, em 48 px. */
  children: React.ReactNode
}

/** Uma conversa no trilho: o avatar da pessoa, quantas mensagens não lidas e se estamos em chamada. */
function RailDmItem({ name, unread, inCall = false, onOpen, children }: RailDmItemProps): React.JSX.Element {
  const label = railDmLabel(name, unread, inCall)
  return (
    <div className="group/rail-item relative flex items-center justify-center">
      <RailIndicator />
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        title={label}
        className={`focus-ring group relative flex h-12 w-12 cursor-pointer items-center justify-center overflow-hidden rounded-[50%] transition-all duration-200 hover:rounded-xl ${
          inCall ? 'ring-2 ring-success' : ''
        }`}
      >
        {children}
      </button>
      {inCall && <RailVoiceBadge mine />}
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-ds-xxs font-bold text-white shadow-md"
        >
          {badgeText(unread)}
        </span>
      )}
    </div>
  )
}

export default RailDmItem
