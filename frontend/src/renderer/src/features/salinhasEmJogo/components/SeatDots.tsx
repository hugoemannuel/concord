import Avatar from '../../../shared/ui/Avatar'
import type { SeatView } from '../api/salinhas'
import { isFree } from '../lib/matches'

/**
 * Os lugares de um lado como bolinhas: a foto de quem pegou, cheia para "já
 * temos" (gente da call sem nome) e tracejada para a vaga livre.
 */
function SeatDots({ seats, size = 36 }: { seats: SeatView[]; size?: number }): React.JSX.Element {
  const filled = seats.filter((s) => !isFree(s)).length
  return (
    <ul aria-label={`${filled} de ${seats.length} lugares preenchidos`} className="flex flex-wrap gap-1.5">
      {seats.map((s) => (
        <li key={`${s.side}-${s.position}`} className="flex" style={{ width: size, height: size }}>
          {s.user_id ? (
            <Avatar userId={s.user_id} name={s.display_name || 'Jogador'} avatarUrl={s.avatar_url} size={size} />
          ) : (
            <span
              aria-hidden="true"
              className={`size-full rounded-full ${s.placeholder ? 'bg-fg/20' : 'border-2 border-dashed border-strong'}`}
            />
          )}
        </li>
      ))}
    </ul>
  )
}

export default SeatDots
