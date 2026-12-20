import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import { MembersIcon, PlusIcon } from '../../../shared/ui/icons'
import { useServerStore } from '../../servers/store/serverStore'
import type { MatchView } from '../api/salinhas'
import { useMatchActions, type MatchActions } from '../hooks/useMatchActions'
import { useOpenMatches } from '../hooks/useOpenMatches'
import { useViewer } from '../hooks/useViewer'
import { homeMatches } from '../lib/homeMatches'
import { matchPath, SALINHAS_PATH, startsLabel, type Viewer } from '../lib/matches'
import { postAction } from '../lib/postAction'
import { teamColumn } from '../lib/team'
import { usePublishMatchStore } from '../store/publishMatchStore'
import MatchManage from './MatchManage'
import { PostButton } from './MatchPostCard'
import TeamsModal from './TeamsModal'

function Header({ match }: { match: MatchView }): React.JSX.Element {
  const a = teamColumn(match, 'a', null)
  return (
    <Link to={matchPath(match.id)} className="focus-ring flex min-w-0 flex-col rounded-md">
      <span className="truncate text-ds-sm font-bold text-strong">
        {match.game} · {match.kind === 'duelo' ? 'desafio' : 'vagas'}
      </span>
      <span className="truncate text-ds-xs text-secondary">
        {match.server.name} · {startsLabel(match.starts_at)} · {a.filled} de {a.size}
      </span>
    </Link>
  )
}

/** A coluna sem dados (testável sem store). */
export function HomeMatchesView({
  mine,
  open,
  viewer,
  actions,
  serverName,
  onPublish,
  onShowTeams
}: {
  mine: MatchView[]
  open: MatchView[]
  viewer: Viewer
  actions: MatchActions
  serverName: (id: string) => string
  onPublish: () => void
  onShowTeams: (match: MatchView) => void
}): React.JSX.Element {
  return (
    <section aria-labelledby="home-salinhas" className="mb-6 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 id="home-salinhas" className="flex-1 text-ds-lg font-bold text-strong">
          Salinhas em Jogo
        </h2>
        <IconButton icon={PlusIcon} label="Publicar partida" onClick={onPublish} />
      </div>
      {mine.length > 0 && (
        <>
          <h3 className="text-ds-xxs font-bold uppercase tracking-wide text-muted">Suas partidas</h3>
          {mine.map((m) => (
            <article key={m.id} className="flex flex-col gap-2 rounded-xl border border-success/40 bg-surface p-3">
              <Header match={m} />
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" icon={MembersIcon} onClick={() => onShowTeams(m)}>
                  Ver os times
                </Button>
                <MatchManage match={m} me={viewer.userId} actions={actions} />
              </div>
            </article>
          ))}
        </>
      )}
      <h3 className="text-ds-xxs font-bold uppercase tracking-wide text-muted">Precisando de gente agora</h3>
      {open.length === 0 ? (
        <p className="text-ds-sm text-muted">Nenhuma partida aberta agora. Publique uma pelo menu do seu servidor.</p>
      ) : (
        open.map((m) => (
          <article key={m.id} className="flex flex-col gap-2 rounded-xl border border-subtle bg-surface p-3">
            <Header match={m} />
            <PostButton match={m} action={postAction(m, viewer, serverName)} actions={actions} />
          </article>
        ))
      )}
      <Link to={SALINHAS_PATH} className="focus-ring self-start rounded-md text-ds-sm font-semibold text-link hover:underline">
        Ver todas as partidas
      </Link>
    </section>
  )
}

/** "Salinhas em Jogo" no topo da coluna da direita da Home. */
function HomeMatchesSection(): React.JSX.Element {
  const lists = useOpenMatches()
  const viewer = useViewer()
  const actions = useMatchActions()
  const servers = useServerStore((s) => s.servers)
  const openPublish = usePublishMatchStore((s) => s.open)
  const [teamsOf, setTeamsOf] = useState<MatchView | null>(null)
  const { mine, open } = useMemo(() => homeMatches(lists, viewer), [lists, viewer])
  const names = useMemo(() => new Map(servers.map((s) => [s.id, s.name])), [servers])
  return (
    <>
      <HomeMatchesView
        mine={mine}
        open={open}
        viewer={viewer}
        actions={actions}
        serverName={(id) => names.get(id) ?? 'seu servidor'}
        onPublish={() => openPublish()}
        onShowTeams={setTeamsOf}
      />
      {teamsOf && <TeamsModal match={teamsOf} me={viewer.userId} actions={actions} onClose={() => setTeamsOf(null)} />}
    </>
  )
}

export default HomeMatchesSection
