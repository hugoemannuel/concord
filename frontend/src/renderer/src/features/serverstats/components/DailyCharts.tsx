import type { StatDay } from '../api/serverStats'
import { dayLabel, hoursOf, voiceLabel } from '../lib/statsFormat'
import { numberLabel } from '../../../shared/lib/numberLabel'
import { LineChart, type ChartSeries } from '../../../shared/ui/chart/LineChart'
import { ScrollTable } from '../../../shared/ui/ScrollTable'
import { StatsBlock, StatsNote, TableDetails } from './StatsBlock'

const voiceHours = (day: StatDay): number | null =>
  day.voice_seconds === null ? null : hoursOf(day.voice_seconds)

function DayRow({ day }: { day: StatDay }): React.JSX.Element {
  return (
    <tr>
      <th scope="row" className="px-3 py-2 font-medium">
        {dayLabel(day.day)}
      </th>
      <td>{numberLabel(day.messages)}</td>
      <td>{numberLabel(day.active)}</td>
      <td>{day.voice_seconds === null ? '—' : voiceLabel(day.voice_seconds)}</td>
      <td>{numberLabel(day.joins)}</td>
      <td>{numberLabel(day.leaves)}</td>
    </tr>
  )
}

/** Mensagens, pessoas, voz e entradas dia a dia, em gráficos e em tabela. */
export function DailyCharts({ series }: { series: StatDay[] }): React.JSX.Element {
  const chart = (title: string, unit: string, lines: ChartSeries[]): React.JSX.Element => (
    <LineChart
      title={title}
      unit={unit}
      times={series.map((d) => d.day)}
      pointLabel={dayLabel}
      series={lines}
      showRange
    />
  )
  return (
    <StatsBlock title="Dia a dia">
      {series.length > 1 ? (
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          {chart('Mensagens por dia', '', [{ label: 'Mensagens', values: series.map((d) => d.messages), slot: 1 }])}
          {chart('Pessoas ativas por dia', '', [
            { label: 'Escreveram ou entraram em voz', values: series.map((d) => d.active), slot: 1 }
          ])}
          {chart('Horas em voz por dia', 'h', [{ label: 'Voz', values: series.map(voiceHours), slot: 1 }])}
          {chart('Entradas e saídas por dia', '', [
            { label: 'Entradas', values: series.map((d) => d.joins), slot: 1 },
            { label: 'Saídas', values: series.map((d) => d.leaves), slot: 2, dashed: true }
          ])}
        </div>
      ) : (
        <StatsNote>Os gráficos aparecem a partir do segundo dia.</StatsNote>
      )}
      <TableDetails summary="Ver os dias em tabela">
        <ScrollTable head={['Dia', 'Mensagens', 'Pessoas ativas', 'Voz', 'Entradas', 'Saídas']}>
          {[...series].reverse().map((d) => (
            <DayRow key={d.day} day={d} />
          ))}
        </ScrollTable>
      </TableDetails>
    </StatsBlock>
  )
}
