import { STATUS_META, type PresenceStatus } from '../../features/friends/lib/presenceStatus'
import { STATUS_SHAPE } from './statusShape'

/**
 * Ícone do status como no Discord: bolinha (online), lua (ausente), bolinha
 * com traço (não perturbe) e anel (invisível/offline). Os recortes são
 * transparentes: mostram o fundo de quem desenha o ícone.
 */
function StatusIcon({
  status,
  size = 10,
  className = ''
}: {
  status: PresenceStatus
  size?: number
  className?: string
}): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d={STATUS_SHAPE[status]} fillRule="evenodd" style={{ fill: STATUS_META[status].color }} />
    </svg>
  )
}

export default StatusIcon
