import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import { TabBar } from '../../../shared/ui/TabBar'
import { GamepadIcon, PlusIcon } from '../../../shared/ui/icons'
import { useServerStore } from '../../servers/store/serverStore'
import type { MatchTab, MatchView } from '../api/salinhas'
import DuelCard from '../components/DuelCard'
import MatchCard from '../components/MatchCard'
import PublishModal from '../components/PublishModal'
import { useMatchActions, type MatchActions } from '../hooks/useMatchActions'
import { useSalinhasList } from '../hooks/useSalinhasList'
import { useServerMatches } from '../hooks/useServerMatches'
import { useViewer } from '../hooks/useViewer'
import type { Viewer } from '../lib/matches'
import { filterServerMatchesByGame } from '../lib/serverMatches'
import { useSalinhasStore } from '../store/salinhasStore'

const TABS: { id: MatchTab; label: string }[] = [
  { id: 'vagas', label: 'Vagas abertas' },
  { id: 'duelo', label: 'Duelos' },
  { id: 'mine', label: 'Minhas partidas' }
]

const EMPTY: Record<MatchTab, string> = {
  vagas: 'Nenhuma vaga aberta agora. Que tal publicar a sua?',
  duelo: 'Nenhum desafio no ar. Lance um e veja quem aceita.',
  mine: 'Você ainda não pegou lugar em nenhuma partida.'
}

function MatchList({
  tab,
  viewer,
  actions
}: {
  tab: MatchTab
  viewer: Viewer
  actions: MatchActions
}): React.JSX.Element {
  const { list, failed } = useSalinhasList(tab)
  if (failed) return <p className="text-ds-sm text-danger">Não deu para carregar as partidas.</p>
  if (!list) return <p className="text-ds-sm text-muted">Carregando…</p>
  if (list.length === 0)
    return (
      <p className="rounded-lg border border-dashed border-normal p-6 text-center text-ds-sm text-muted">
        {EMPTY[tab]}
      </p>
    )
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
      {list.map((m: MatchView) => (
        <li key={m.id} className="min-w-0">
          {m.kind === 'vagas' ? (
            <MatchCard match={m} viewer={viewer} actions={actions} />
          ) : (
            <DuelCard match={m} viewer={viewer} actions={actions} />
          )}
        </li>
      ))}
    </ul>
  )
}

export function ServerMatchListView({
  list,
  failed,
  filter,
  viewer,
  actions
}: {
  list: MatchView[] | null
  failed: boolean
  filter: string
  viewer: Viewer
  actions: MatchActions
}): React.JSX.Element {
  if (failed)
    return (
      <p role="alert" className="text-ds-sm text-danger">
        Não deu para carregar as partidas deste servidor.
      </p>
    )
  if (!list) return <p className="text-ds-sm text-muted">Carregando…</p>
  const matches = filterServerMatchesByGame(list, filter)
  if (matches.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-normal p-6 text-center text-ds-sm text-muted">
        {filter.trim()
          ? 'Nenhuma partida encontrada para esse jogo.'
          : 'Ninguém abriu vagas neste servidor ainda.'}
      </p>
    )
  }
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
      {matches.map((match) => (
        <li key={match.id} className="min-w-0">
          {match.kind === 'vagas' ? (
            <MatchCard match={match} viewer={viewer} actions={actions} />
          ) : (
            <DuelCard match={match} viewer={viewer} actions={actions} />
          )}
        </li>
      ))}
    </ul>
  )
}

function ServerMatchList({
  serverId,
  filter,
  refresh,
  viewer,
  actions
}: {
  serverId: string
  filter: string
  refresh: number
  viewer: Viewer
  actions: MatchActions
}): React.JSX.Element {
  const { list, failed } = useServerMatches(serverId, refresh)
  return (
    <ServerMatchListView
      list={list}
      failed={failed}
      filter={filter}
      viewer={viewer}
      actions={actions}
    />
  )
}

/** Painel do Salinhas em Jogo (canvas, telas 1 e 5): aberto pelo "Ver todas as partidas" da Home e da lista de canais. */
function SalinhasEmJogo(): React.JSX.Element {
  const [tab, setTab] = useState<MatchTab>('vagas')
  const [publishing, setPublishing] = useState(false)
  const [gameFilter, setGameFilter] = useState('')
  const [refreshServerMatches, setRefreshServerMatches] = useState(0)
  const [searchParams] = useSearchParams()
  const serverId = searchParams.get('server')
  const viewer = useViewer()
  const actions = useMatchActions()
  const servers = useServerStore((s) => s.servers)
  const publishServers = serverId ? servers.filter((server) => server.id === serverId) : servers
  const load = useSalinhasStore((s) => s.load)
  const tabId = useCallback((id: string) => `salinhas-tab-${id}`, [])
  const published = (m: MatchView): void => {
    setPublishing(false)
    if (serverId) {
      setRefreshServerMatches((count) => count + 1)
      return
    }
    const nextTab: MatchTab = m.kind === 'vagas' ? 'vagas' : 'duelo'
    setTab(nextTab)
    void load(nextTab).catch(() => {})
  }
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary text-strong">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-3 border-b border-subtle px-4 py-2">
        <GamepadIcon className="size-6 text-brand" />
        <h1 className="flex-1 text-ds-md font-bold text-strong">Salinhas em Jogo</h1>
        <Button
          variant="contrast"
          icon={PlusIcon}
          className="hidden sm:inline-flex"
          onClick={() => setPublishing(true)}
          disabled={publishServers.length === 0}
        >
          Publicar partida
        </Button>
      </header>
      {serverId ? (
        <div className="flex flex-col gap-3 border-b border-subtle px-4 py-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <h2 id="salinhas-server-matches-title" className="text-ds-md font-semibold text-strong">
              Procurando time neste servidor
            </h2>
            <p className="text-ds-sm text-secondary">Entre em uma vaga aberta por alguém daqui.</p>
          </div>
          <label className="flex flex-col gap-1.5 sm:w-64">
            <span className="text-ds-xs font-semibold uppercase tracking-wide text-secondary">
              Buscar jogo
            </span>
            <input
              className="glass-input"
              value={gameFilter}
              onChange={(e) => setGameFilter(e.target.value)}
              placeholder="Ex.: Valorant"
            />
          </label>
        </div>
      ) : (
        <TabBar
          tabs={TABS}
          active={tab}
          onSelect={(id) => setTab(id as MatchTab)}
          panelId="salinhas-panel"
          tabId={tabId}
          label="Tipo de partida"
        />
      )}
      <main
        id="salinhas-panel"
        role="tabpanel"
        aria-labelledby={serverId ? 'salinhas-server-matches-title' : tabId(tab)}
        className="flex-1 overflow-y-auto p-4 sm:p-6"
      >
        <div className="mx-auto flex max-w-5xl flex-col gap-5">
          {serverId ? (
            <ServerMatchList
              serverId={serverId}
              filter={gameFilter}
              refresh={refreshServerMatches}
              viewer={viewer}
              actions={actions}
            />
          ) : (
            <>
              <p className="text-ds-sm text-secondary">
                Complete o time com gente de outros servidores ou desafie uma salinha inteira.
              </p>
              <MatchList tab={tab} viewer={viewer} actions={actions} />
            </>
          )}
        </div>
      </main>
      <div className="shrink-0 border-t border-subtle p-3 sm:hidden">
        <Button
          variant="contrast"
          size="lg"
          icon={PlusIcon}
          className="w-full"
          onClick={() => setPublishing(true)}
          disabled={publishServers.length === 0}
        >
          Publicar partida
        </Button>
      </div>
      {publishing && (
        <PublishModal
          servers={publishServers}
          onClose={() => setPublishing(false)}
          onPublished={published}
        />
      )}
    </div>
  )
}

export default SalinhasEmJogo
