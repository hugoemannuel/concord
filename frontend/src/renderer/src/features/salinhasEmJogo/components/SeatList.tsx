import Avatar from '../../../shared/ui/Avatar'
import type { SeatView } from '../api/salinhas'

function seatName(s: SeatView, me: string | null): string {
  if (s.user_id) return s.user_id === me ? `${s.display_name || 'Você'} (você)` : s.display_name || 'Jogador'
  return s.placeholder ? 'Já está na call' : 'Vaga livre'
}

/** Os lugares de um lado com nome (detalhe da partida). */
function SeatList({ seats, me }: { seats: SeatView[]; me: string | null }): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-2">
      {seats.map((s) => (
        <li
          key={`${s.side}-${s.position}`}
          className={`flex min-h-12 items-center gap-3 rounded-lg px-3 ${s.user_id === me && me ? 'bg-fg/15' : 'bg-surface'}`}
        >
          {s.user_id ? (
            <Avatar userId={s.user_id} name={s.display_name || 'Jogador'} avatarUrl={s.avatar_url} size={32} />
          ) : (
            <span aria-hidden="true" className={`size-8 shrink-0 rounded-full ${s.placeholder ? 'bg-fg/20' : 'border-2 border-dashed border-strong'}`} />
          )}
          <span className={`min-w-0 truncate text-ds-sm ${s.user_id ? 'font-semibold text-normal' : 'text-muted'}`}>{seatName(s, me)}</span>
        </li>
      ))}
    </ul>
  )
}

export default SeatList
