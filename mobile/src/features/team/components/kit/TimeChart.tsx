import { LineChart, type ChartSeries } from '../../../../shared/ui/chart/LineChart'

interface TimeChartProps {
  title: string
  unit: string
  times: string[]
  pointLabel: (time: string) => string
  series: ChartSeries[]
}

/** Gráfico de linhas de um relatório; sem ponto nenhum, não há o que desenhar. */
export function TimeChart(props: TimeChartProps) {
  return props.times.length > 0 ? <LineChart {...props} /> : null
}
