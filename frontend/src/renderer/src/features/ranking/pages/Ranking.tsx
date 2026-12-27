import { useEffect, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import type { Ranking as RankingData } from '../api/ranking'
import MyRankBar from '../components/MyRankBar'
import PodiumCard from '../components/PodiumCard'
import RankRow from '../components/RankRow'
import RankingShell from '../components/RankingShell'
import RankingTabs, { tabId } from '../components/RankingTabs'
import { RankingSkeleton } from '../components/RankingSkeleton'
import { podiumGridClass, podiumSlots, splitRanking } from '../lib/ranking'
import { rankingTabFromSearch, tabSearch, type RankingTab } from '../lib/serverRanking'
import { useRankingStore } from '../store/rankingStore'
import ServerRanking from './ServerRankingView'

interface ViewProps {
  ranking: RankingData | null
  loading: boolean
  error: string | null
  onRetry: () => void
  tabs?: ReactNode
  panelLabelledBy?: string
}

function RankingList({ ranking }: { ranking: RankingData }): React.JSX.Element {
  const { podium, rest } = splitRanking(ranking.entries)
  const myPosition = ranking.me?.position
  return (
    <>
      <ol aria-label="Pódio" className={podiumGridClass(podium.length)}>
        {podiumSlots(podium).map((slot) => (
          <PodiumCard
            key={slot.entry.position}
            slot={slot}
            isMe={slot.entry.position === myPosition}
          />
        ))}
      </ol>
      {rest.length > 0 && (
        <ol aria-label="Classificação" className="mx-auto flex w-full max-w-3xl flex-col gap-1.5">
          {rest.map((entry) => (
            <RankRow key={entry.position} entry={entry} isMe={entry.position === myPosition} />
          ))}
        </ol>
      )}
    </>
  )
}

function RankingBody({ ranking, loading, error, onRetry }: ViewProps): React.JSX.Element {
  if (loading) return <RankingSkeleton />
  if (ranking === null) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-ds-sm text-danger">{error ?? 'Não foi possível carregar o ranking.'}</p>
        <Button variant="ghost" onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (ranking.entries.length === 0) {
    return (
      <p className="text-ds-sm text-muted">
        Ninguém no ranking ainda. Entre numa call e seja o primeiro!
      </p>
    )
  }
  return <RankingList ranking={ranking} />
}

export function RankingView(props: ViewProps): React.JSX.Element {
  const { ranking, error, onRetry, tabs, panelLabelledBy } = props
  return (
    <RankingShell
      wide
      tabs={tabs}
      panelLabelledBy={panelLabelledBy}
      staleError={ranking ? error : null}
      onRetry={onRetry}
      footer={ranking && ranking.entries.length > 0 && <MyRankBar me={ranking.me} />}
    >
      <RankingBody {...props} />
    </RankingShell>
  )
}

/** Aba Pessoas: o rank de pessoas, como sempre foi. */
function PeopleRanking({ tabs, panelLabelledBy }: { tabs: ReactNode; panelLabelledBy: string }): React.JSX.Element {
  const ranking = useRankingStore((s) => s.ranking)
  const loading = useRankingStore((s) => s.loading)
  const error = useRankingStore((s) => s.error)
  const fetch = useRankingStore((s) => s.fetch)

  useEffect(() => {
    void fetch()
  }, [fetch])

  return (
    <RankingView
      ranking={ranking}
      loading={loading}
      error={error}
      onRetry={() => void fetch()}
      tabs={tabs}
      panelLabelledBy={panelLabelledBy}
    />
  )
}

/** Tela Rank global: abas Pessoas e Servidores; a aba fica na URL (?aba=servidores). */
function Ranking(): React.JSX.Element {
  const location = useLocation()
  const navigate = useNavigate()
  const tab = rankingTabFromSearch(location.search)
  const change = (next: RankingTab): void => {
    if (next !== tab) void navigate({ search: tabSearch(next) }, { replace: true })
  }
  const tabs = <RankingTabs tab={tab} onChange={change} />
  return tab === 'servidores' ? (
    <ServerRanking tabs={tabs} panelLabelledBy={tabId(tab)} />
  ) : (
    <PeopleRanking tabs={tabs} panelLabelledBy={tabId(tab)} />
  )
}

export default Ranking
