import { timeLabel } from '../../lib/timeLabel'

/** A hora da última linha; velha (o coletor parou) vira aviso. */
export function LastCollected({
  minute,
  stale
}: {
  minute: string
  stale: boolean
}): React.JSX.Element {
  return (
    <p className={`text-ds-xs ${stale ? 'text-warning' : 'text-muted'}`}>
      Última coleta: {timeLabel(minute)}
      {stale && ' (parada: os números de agora estão velhos)'}
    </p>
  )
}

/** Grade dos gráficos: um por linha no celular, dois em telas largas. */
export function ChartGrid({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <div className="grid gap-3 lg:grid-cols-2">{children}</div>
}
