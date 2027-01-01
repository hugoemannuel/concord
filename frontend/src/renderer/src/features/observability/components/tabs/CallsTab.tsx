import { worstLists } from '../../lib/worstByKind'
import { CallHealthTable } from '../CallHealthTable'
import { FilteredReportGate } from '../LiveReportGate'
import { WorstSessions } from '../WorstSessions'

/** Aba Chamadas: a voz por app e versão e as piores sessões, com o motivo provável. */
export default function CallsTab({ days }: { days: number }): React.JSX.Element {
  return (
    <FilteredReportGate days={days}>
      {(report) => (
        <>
          {report.call_health && <CallHealthTable rows={report.call_health} />}
          <WorstSessions
            title="Piores chamadas e por quê"
            empty="Nenhuma chamada ruim no período."
            rows={worstLists(report).calls}
          />
        </>
      )}
    </FilteredReportGate>
  )
}
