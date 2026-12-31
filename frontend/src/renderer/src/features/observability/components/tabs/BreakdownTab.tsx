import { BreakdownTables } from '../BreakdownTables'
import { FilteredReportGate } from '../LiveReportGate'

/** Aba Distribuição: as sessões por sistema, placa, codec, conexão, plataforma, rede e aparelho. */
export default function BreakdownTab({ days }: { days: number }): React.JSX.Element {
  return (
    <FilteredReportGate days={days}>
      {(report) => <BreakdownTables breakdown={report.breakdown} />}
    </FilteredReportGate>
  )
}
