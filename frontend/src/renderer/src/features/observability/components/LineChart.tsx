import { LineChart as Chart, type LineChartProps } from '../../../shared/ui/chart/LineChart'
import { timeLabel } from '../lib/timeLabel'

/** O gráfico de linhas com dia, mês e hora em cada ponto. */
export function LineChart(props: Omit<LineChartProps, 'pointLabel'>): React.JSX.Element {
  return <Chart {...props} pointLabel={timeLabel} />
}
