import Button from '../../../shared/ui/Button'
import { CheckIcon, HeadsetIcon, MembersIcon } from '../../../shared/ui/icons'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { freeSeats, startsLabel } from '../lib/matches'
import type { PostAction } from '../lib/postAction'
import { namesLine, teamColumn, type TeamColumn } from '../lib/team'
import { ManageButton } from './MatchManage'

function SideBox({ col, tone }: { col: TeamColumn; tone: 'a' | 'b' }): React.JSX.Element {
  if (!col.server) {
    return (
      <div className="flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-dashed border-strong p-2.5 text-center">
        <span className="text-ds-sm font-semibold text-muted">Esperando rival</span>
        <span className="text-ds-xs text-muted">enviado aos servidores participantes</span>
      </div>
    )
  }
  const ring = tone === 'a' ? 'border-success' : 'border-brand'
  return (
    <div
      className={`flex min-w-0 flex-col items-center gap-0.5 rounded-lg border-2 p-2.5 text-center ${ring}`}
    >
      <span className="w-full truncate text-ds-sm font-bold text-strong">{col.server.name}</span>
      <span className={`text-ds-xs font-semibold ${tone === 'a' ? 'text-success' : 'text-link'}`}>
        {col.filled} de {col.size}
      </span>
      {namesLine(col) && <span className="w-full text-ds-xs text-secondary">{namesLine(col)}</span>}
    </div>
  )
}

/** As vagas que faltam (lado direito do cartão nas vagas). */
function OpenSeatsBox({ match }: { match: MatchView }): React.JSX.Element {
  const free = freeSeats(match)
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-dashed border-strong p-2.5 text-center">
      <span className="text-ds-sm font-semibold text-strong">
        {free === 0 ? 'Time completo' : free === 1 ? '1 vaga' : `${free} vagas`}
      </span>
      {free > 0 && (
        <span className="text-ds-xs text-muted">
          aberta{free > 1 ? 's' : ''} a{' '}
          {match.audience === 'server' ? 'membros deste servidor' : 'outros servidores'}
        </span>
      )}
    </div>
  )
}

export function PostButton({
  match,
  action,
  actions
}: {
  match: MatchView
  action: PostAction
  actions: MatchActions
}): React.JSX.Element | null {
  const busy = actions.busy === match.id
  switch (action.kind) {
    case 'join':
      return (
        <Button
          variant="contrast"
          size="lg"
          loading={busy}
          onClick={() => actions.claim(match, action.side)}
        >
          {action.label}
        </Button>
      )
    case 'accept':
      return (
        <Button
          variant="contrast"
          size="lg"
          loading={busy}
          onClick={() => actions.accept(match, action.serverId)}
        >
          {action.label}
        </Button>
      )
    case 'mine':
      return (
        <div className="flex flex-wrap gap-2">
          <span
            role="status"
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-success/15 px-3 text-ds-sm font-semibold text-success"
          >
            <CheckIcon size={16} />
            Você está no time
          </span>
          <Button
            variant="secondary"
            size="lg"
            icon={HeadsetIcon}
            onClick={() => actions.joinCall(match)}
          >
            Entrar na call
          </Button>
        </div>
      )
    case 'needsManager':
      return (
        <p className="text-ds-sm text-secondary">
          Quem gerencia o servidor aceita o desafio. Depois, o time confirma aqui.
        </p>
      )
    case 'full':
      return <p className="text-ds-sm font-semibold text-muted">Time completo</p>
    case 'closed':
      return <p className="text-ds-sm font-semibold text-muted">{action.label}</p>
    default:
      return null
  }
}

/** O cartão da partida no post do Salinha Bot (sem store: recebe tudo por props). */
export function MatchPostCardView({
  match,
  action,
  actions,
  canRemove,
  onShowTeams
}: {
  match: MatchView
  action: PostAction
  actions: MatchActions
  /** Quem publicou ou gerencia o servidor que publicou remove pelo próprio post. */
  canRemove: boolean
  onShowTeams: () => void
}): React.JSX.Element {
  const a = teamColumn(match, 'a', null)
  const format = match.kind === 'duelo' ? `${match.team_size} contra ${match.team_size}` : 'vagas'
  return (
    <article className="mt-2 flex w-full max-w-lg flex-col gap-3 rounded-xl border border-subtle bg-surface p-4">
      <header className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h3 className="text-ds-md font-bold text-strong">
          {match.game} · {format}
        </h3>
        <span className="text-ds-xs text-secondary sm:ml-auto">
          {startsLabel(match.starts_at)} · call {match.channel_name}
        </span>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <SideBox col={a} tone="a" />
        <span className="text-ds-xs font-bold text-muted">
          {match.kind === 'duelo' ? 'VS' : '+'}
        </span>
        {match.kind === 'duelo' ? (
          <SideBox col={teamColumn(match, 'b', null)} tone="b" />
        ) : (
          <OpenSeatsBox match={match} />
        )}
      </div>
      {match.note && <p className="text-ds-sm text-secondary">{match.note}</p>}
      <PostButton match={match} action={action} actions={actions} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" icon={MembersIcon} onClick={onShowTeams}>
          Ver os times
        </Button>
        {canRemove && <ManageButton kind="cancel" match={match} actions={actions} quiet />}
      </div>
    </article>
  )
}

export default MatchPostCardView
