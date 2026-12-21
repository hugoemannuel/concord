import type { ServerStats } from '../api/serverStats'
import { countingNotes, isEmptyStats, newcomersLine, statTiles } from '../lib/statsFormat'
import { ChartIcon } from '../../../shared/ui/icons'
import { StatTile } from '../../../shared/ui/StatTile'
import { BusyHours } from './BusyHours'
import { DailyCharts } from './DailyCharts'
import { StatsBlock, StatsNote } from './StatsBlock'
import { TopChannels } from './TopChannels'

function EmptyStats(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-subtle px-4 py-8 text-center">
      <ChartIcon size={24} className="text-muted" />
      <p className="text-ds-md font-medium text-strong">Ainda não há o que mostrar</p>
      <p className="max-w-md text-ds-sm text-muted">
        Quando as pessoas conversarem ou entrarem em voz, os números aparecem aqui no dia seguinte.
      </p>
    </div>
  )
}

/** A tela com os dados na mão (sem buscar nada). */
export function StatsReport({ stats }: { stats: ServerStats }): React.JSX.Element {
  const empty = isEmptyStats(stats)
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        {statTiles(stats).map((t) => (
          <StatTile key={t.label} {...t} />
        ))}
      </div>
      {empty ? (
        <EmptyStats />
      ) : (
        <>
          <DailyCharts series={stats.series} />
          <BusyHours hours={stats.hours} minPeople={stats.min_people} />
          <TopChannels channels={stats.channels} minPeople={stats.min_people} />
          <StatsBlock title="Quem entrou continua por aqui?">
            <p className="text-ds-sm text-normal">
              {stats.newcomers
                ? newcomersLine(stats.newcomers)
                : `Aparece quando pelo menos ${stats.min_people} pessoas novas completarem duas semanas no servidor.`}
            </p>
          </StatsBlock>
        </>
      )}
      <div className="flex flex-col gap-1 border-t border-subtle pt-4">
        {countingNotes(stats).map((note) => (
          <StatsNote key={note}>{note}</StatsNote>
        ))}
      </div>
    </div>
  )
}
