import { hourBars, peakLine } from '../lib/statsFormat'
import { numberLabel } from '../../../shared/lib/numberLabel'
import { BarChart } from '../../../shared/ui/chart/BarChart'
import { ScrollTable } from '../../../shared/ui/ScrollTable'
import { StatsBlock, StatsNote, TableDetails } from './StatsBlock'

/** Em que horas do dia há mais gente (só horas com gente suficiente). */
export function BusyHours({ hours, minPeople }: { hours: (number | null)[]; minPeople: number }): React.JSX.Element {
  const peak = peakLine(hours)
  const bars = hourBars(hours)
  const few = `menos de ${minPeople} pessoas`
  return (
    <StatsBlock title="Horários de maior movimento">
      {peak ? (
        <>
          <StatsNote>{peak}</StatsNote>
          <BarChart title="Pessoas ativas por horário" unit="em média" bars={bars} emptyLabel={few} labelEvery={6} />
          <StatsNote>Horário de Brasília. Horários com {few} no período ficam vazios.</StatsNote>
          <TableDetails summary="Ver os horários em tabela">
            <ScrollTable head={['Horário', 'Pessoas ativas, em média']}>
              {bars.map((bar) => (
                <tr key={bar.label}>
                  <th scope="row" className="px-3 py-2 font-medium">
                    {bar.label}
                  </th>
                  <td>{bar.value === null ? few : numberLabel(bar.value)}</td>
                </tr>
              ))}
            </ScrollTable>
          </TableDetails>
        </>
      ) : (
        <StatsNote>
          Um horário aparece quando pelo menos {minPeople} pessoas participam nele durante o período.
        </StatsNote>
      )}
    </StatsBlock>
  )
}
