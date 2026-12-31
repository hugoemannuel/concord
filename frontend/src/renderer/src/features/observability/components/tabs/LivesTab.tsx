import { worstLists } from '../../lib/worstByKind'
import { FilteredReportGate } from '../LiveReportGate'
import { LivesTable } from '../LivesTable'
import { WorstSessions } from '../WorstSessions'

/** Aba Lives: as lives recentes e as piores sessões de live (quem transmite e quem assiste). */
export default function LivesTab({ days }: { days: number }): React.JSX.Element {
  return (
    <FilteredReportGate days={days}>
      {(report) => (
        <>
          <LivesTable rows={report.lives} />
          <WorstSessions
            title="Piores lives e por quê"
            empty="Nenhuma live ruim no período."
            rows={worstLists(report).lives}
          />
        </>
      )}
    </FilteredReportGate>
  )
}
