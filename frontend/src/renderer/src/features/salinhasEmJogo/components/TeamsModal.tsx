import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import Modal from '../../../shared/ui/Modal'
import ServerIcon from '../../../shared/ui/ServerIcon'
import { XIcon } from '../../../shared/ui/icons'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { isCaptain, mySeat, startsLabel } from '../lib/matches'
import { teams, type TeamColumn, type TeamSlot } from '../lib/team'

function SlotAvatar({ slot }: { slot: TeamSlot }): React.JSX.Element {
  if (slot.userId) return <Avatar userId={slot.userId} name={slot.name} avatarUrl={slot.avatarUrl} size={28} />
  const look = slot.placeholder ? 'bg-fg/20' : 'border-2 border-dashed border-strong'
  return <span aria-hidden="true" className={`size-7 shrink-0 rounded-full ${look}`} />
}

function SlotStatus({ slot }: { slot: TeamSlot }): React.JSX.Element | null {
  if (slot.free) return <span className="text-ds-xs text-muted">esperando alguém</span>
  return slot.userId ? <span className="text-ds-xs text-success">confirmado</span> : null
}

function SlotRow({ slot, onKick }: { slot: TeamSlot; onKick: () => void }): React.JSX.Element {
  return (
    <li className={`flex min-h-11 items-center gap-2.5 rounded-lg px-2 ${slot.free ? '' : 'bg-surface'}`}>
      <SlotAvatar slot={slot} />
      <span className={`min-w-0 truncate text-ds-sm ${slot.free ? 'text-muted' : 'font-semibold text-normal'}`}>
        {slot.name}
        {slot.me && <span className="font-normal text-muted"> (você)</span>}
      </span>
      {slot.tag && <span className="shrink-0 rounded bg-fg/15 px-1.5 py-px text-ds-xxs font-bold text-secondary">{slot.tag}</span>}
      <span className="ml-auto flex shrink-0 items-center gap-1">
        <SlotStatus slot={slot} />
        {slot.canKick && <IconButton icon={XIcon} label={`Tirar ${slot.name} do time`} size="sm" onClick={onKick} />}
      </span>
    </li>
  )
}

function TeamList({ col, onKick }: { col: TeamColumn; onKick: (userId: string) => void }): React.JSX.Element {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-xl border border-subtle p-3">
      <header className="flex min-w-0 items-center gap-2">
        {col.server ? (
          <>
            <ServerIcon name={col.server.name} iconUrl={col.server.icon_url} size="sm" shape="xl" />
            <h3 className="min-w-0 truncate text-ds-sm font-bold text-strong">{col.server.name}</h3>
          </>
        ) : (
          <h3 className="text-ds-sm font-bold text-muted">Esperando rival</h3>
        )}
        <span className="ml-auto shrink-0 text-ds-xs text-secondary">
          {col.filled} de {col.size}
        </span>
      </header>
      <ul className="flex flex-col gap-1">
        {col.slots.map((slot) => (
          <SlotRow key={slot.key} slot={slot} onKick={() => slot.userId && onKick(slot.userId)} />
        ))}
      </ul>
    </section>
  )
}

/** A escalação sem o Modal (testável sem portal). */
export function TeamsView({
  match,
  me,
  actions,
  onClose
}: {
  match: MatchView
  me: string | null
  actions: MatchActions
  onClose: () => void
}): React.JSX.Element {
  const cols = teams(match, me)
  const canLeave = Boolean(mySeat(match, me)) && !isCaptain(match, me) && match.status === 'open'
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ds-sm text-secondary">
        {match.game} · {startsLabel(match.starts_at)} · call {match.channel_name}
      </p>
      <div className={`grid grid-cols-1 gap-3 ${cols.length > 1 ? 'md:grid-cols-2' : ''}`}>
        {cols.map((col) => (
          <TeamList key={col.side} col={col} onKick={(userId) => actions.kick(match, userId)} />
        ))}
      </div>
      <p className="text-ds-xs text-muted">
        Quem criou a partida (e quem aceitou, no outro time) pode tirar alguém do time. A vaga volta a ficar aberta.
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {canLeave && (
          <Button variant="ghost" loading={actions.busy === match.id} onClick={() => actions.release(match)}>
            Sair do time
          </Button>
        )}
        <Button variant="contrast" onClick={onClose}>
          Fechar
        </Button>
      </div>
    </div>
  )
}

/** "Times da partida": os dois lados, quem confirmou e as vagas que faltam. */
function TeamsModal(props: {
  match: MatchView
  me: string | null
  actions: MatchActions
  onClose: () => void
}): React.JSX.Element {
  return (
    <Modal open title="Times da partida" onClose={props.onClose} wide>
      <TeamsView {...props} />
    </Modal>
  )
}

export default TeamsModal
