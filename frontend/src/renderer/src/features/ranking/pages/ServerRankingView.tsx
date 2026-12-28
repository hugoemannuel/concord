import { useEffect, type ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import OfficialServerButton from '../../oficial/components/OfficialServerButton'
import type { ServerRanking } from '../api/serverRanking'
import MyServersBar from '../components/MyServersBar'
import RankingShell from '../components/RankingShell'
import { RankingSkeleton } from '../components/RankingSkeleton'
import ServerPodiumCard from '../components/ServerPodiumCard'
import ServerRankRow from '../components/ServerRankRow'
import { podiumOrder, serverEntryKey, splitServerRanking } from '../lib/serverRanking'
import { useServerRankingStore } from '../store/serverRankingStore'

interface ViewProps {
  ranking: ServerRanking | null
  loading: boolean
  error: string | null
  onRetry: () => void
  tabs?: ReactNode
  action?: ReactNode
  panelLabelledBy?: string
}

function ServerList({ ranking }: { ranking: ServerRanking }): React.JSX.Element {
  const { podium, rest } = splitServerRanking(ranking.entries)
  return (
    <>
      <ol aria-label="Pódio" className="flex items-end gap-2 sm:gap-4">
        {podiumOrder(podium).map((slot) => (
          <ServerPodiumCard key={serverEntryKey(slot.entry)} slot={slot} />
        ))}
      </ol>
      {rest.length > 0 && (
        <ol aria-label="Classificação" className="flex flex-col gap-0.5">
          {rest.map((entry) => (
            <ServerRankRow key={serverEntryKey(entry)} entry={entry} />
          ))}
        </ol>
      )}
    </>
  )
}

function ServerRankingBody({ ranking, loading, error, onRetry }: ViewProps): React.JSX.Element {
  if (loading) return <RankingSkeleton />
  if (ranking === null) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-ds-sm text-danger">{error ?? 'Não foi possível carregar o rank de servidores.'}</p>
        <Button variant="ghost" onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (ranking.entries.length === 0) {
    return <p className="text-ds-sm text-muted">Nenhum servidor no rank ainda.</p>
  }
  return <ServerList ranking={ranking} />
}

export function ServerRankingView(props: ViewProps): React.JSX.Element {
  const { ranking, error, onRetry, tabs, action, panelLabelledBy } = props
  return (
    <RankingShell
      tabs={tabs}
      action={action}
      panelLabelledBy={panelLabelledBy}
      staleError={ranking ? error : null}
      onRetry={onRetry}
      footer={ranking && <MyServersBar mine={ranking.mine} />}
    >
      <ServerRankingBody {...props} />
    </RankingShell>
  )
}

/** Aba Servidores: carrega o rank ao abrir. */
function ServerRanking({ tabs, panelLabelledBy }: { tabs?: ReactNode; panelLabelledBy?: string }): React.JSX.Element {
  const ranking = useServerRankingStore((s) => s.ranking)
  const loading = useServerRankingStore((s) => s.loading)
  const error = useServerRankingStore((s) => s.error)
  const fetch = useServerRankingStore((s) => s.fetch)

  useEffect(() => {
    void fetch()
  }, [fetch])

  return (
    <ServerRankingView
      ranking={ranking}
      loading={loading}
      error={error}
      onRetry={() => void fetch()}
      tabs={tabs}
      action={<OfficialServerButton />}
      panelLabelledBy={panelLabelledBy}
    />
  )
}

export default ServerRanking
