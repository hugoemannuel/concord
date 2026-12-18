import { memo, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import ServerIcon from '../../../shared/ui/ServerIcon'
import { HeadsetIcon } from '../../../shared/ui/icons'
import { SALINHA_BOT_USER_ID } from '../../music/lib/bots'
import type { MatchView } from '../api/salinhas'
import { useMatchActions, type MatchActions } from '../hooks/useMatchActions'
import { matchIdInMessage } from '../lib/matchLink'
import { matchPath, startsLabel } from '../lib/matches'
import { useSalinhasStore } from '../store/salinhasStore'

function Title({ match }: { match: MatchView }): React.JSX.Element {
  if (match.kind === 'vagas' || !match.challenger) {
    return (
      <div className="flex min-w-0 items-center gap-2">
        <ServerIcon name={match.server.name} iconUrl={match.server.icon_url} size="md" shape="xl" />
        <span className="truncate text-ds-sm font-semibold text-strong">{match.server.name}</span>
      </div>
    )
  }
  return (
    <div className="flex min-w-0 items-center gap-2">
      <ServerIcon name={match.server.name} iconUrl={match.server.icon_url} size="md" shape="xl" />
      <span className="text-ds-xs font-bold text-muted">VS</span>
      <ServerIcon name={match.challenger.name} iconUrl={match.challenger.icon_url} size="md" shape="xl" />
      <span className="truncate text-ds-sm font-semibold text-strong">
        {match.server.name} x {match.challenger.name}
      </span>
    </div>
  )
}

/** O cartão sem dados (testável sem store). */
export function MatchInviteCardView({ match, actions }: { match: MatchView; actions: MatchActions }): React.JSX.Element {
  const open = match.status === 'open'
  return (
    <div className="mt-2 flex max-w-md flex-col gap-3 rounded-lg border border-subtle bg-surface p-4">
      <Title match={match} />
      <div className="flex flex-col gap-0.5">
        <span className="text-ds-md font-bold text-strong">{match.game}</span>
        <span className="text-ds-sm text-secondary">
          {startsLabel(match.starts_at)} · call {match.channel_name}
          {!open && ' · encerrada'}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {open && (
          <Button variant="contrast" icon={HeadsetIcon} className="flex-1" onClick={() => actions.joinCall(match)}>
            Entrar na call
          </Button>
        )}
        <Link
          to={matchPath(match.id)}
          className="focus-ring flex min-h-10 flex-1 items-center justify-center rounded-md bg-fg/10 px-4 text-ds-sm font-medium text-strong hover:bg-fg/15"
        >
          Ver a partida
        </Link>
      </div>
    </div>
  )
}

function MatchInviteCard({ id }: { id: string }): React.JSX.Element | null {
  const match = useSalinhasStore((s) => s.byId[id])
  const loadOne = useSalinhasStore((s) => s.loadOne)
  const actions = useMatchActions()
  useEffect(() => {
    void loadOne(id)
  }, [id, loadOne])
  return match ? <MatchInviteCardView match={match} actions={actions} /> : null
}

/** O link da partida na DM do Salinha Bot vira um cartão com "Entrar na call". */
function MatchInviteEmbed({ content, authorId }: { content: string; authorId: string }): React.JSX.Element | null {
  const id = useMemo(() => (authorId === SALINHA_BOT_USER_ID ? matchIdInMessage(content) : null), [authorId, content])
  return id ? <MatchInviteCard id={id} /> : null
}

export default memo(MatchInviteEmbed)
