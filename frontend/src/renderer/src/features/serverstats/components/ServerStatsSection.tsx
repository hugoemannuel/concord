import { useState } from 'react'
import { useServerStore } from '../../servers/store/serverStore'
import { useServerStats, type ServerStatsState } from '../hooks/useServerStats'
import { DEFAULT_PERIOD, STATS_PERIODS } from '../lib/statsFormat'
import Button from '../../../shared/ui/Button'
import { PeriodPicker } from '../../../shared/ui/PeriodPicker'
import { Skeleton, SkeletonRegion } from '../../../shared/ui/skeleton/Skeleton'
import { StatsReport } from './StatsReport'

export function ServerStatsBody({
  state,
  onRetry
}: {
  state: ServerStatsState
  onRetry: () => void
}): React.JSX.Element {
  if (state.status === 'loading') {
    return (
      <SkeletonRegion label="Carregando as estatísticas" className="flex flex-col gap-3">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </SkeletonRegion>
    )
  }
  if (state.status === 'error') {
    return (
      <div className="flex flex-wrap items-center gap-3 text-ds-sm text-muted" role="alert">
        Não foi possível carregar as estatísticas.
        <Button variant="ghost" size="sm" onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  return <StatsReport stats={state.stats} />
}

/**
 * Configurações do servidor > Estatísticas: se o servidor cresce, se as pessoas
 * conversam e o que usam (docs/adr/0120). Só totais, com Gerenciar servidor.
 */
export default function ServerStatsSection(): React.JSX.Element {
  const serverId = useServerStore((s) => s.currentServer?.id)
  const [days, setDays] = useState<number>(DEFAULT_PERIOD)
  const { state, reload } = useServerStats(serverId, days)
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ds-sm text-muted">Só totais do servidor: ninguém aparece pelo nome.</p>
        <PeriodPicker periods={STATS_PERIODS} days={days} onChange={setDays} />
      </div>
      <ServerStatsBody state={state} onRetry={reload} />
    </div>
  )
}
