import type { ComponentType } from 'react'
import type { EndpointRow } from '../../api/apmTypes'
import { formatCount } from '../../lib/apmFormat'
import { AlertCircleIcon, DatabaseIcon, type IconProps } from '../../../../shared/ui/icons'

/** O que salta aos olhos numa rota, embaixo do nome dela. */
export function RouteBadges({ row }: { row: EndpointRow }): React.JSX.Element | null {
  const refused = row.errors - row.errors_5xx
  if (!row.has_n_plus_one && row.errors === 0) return null
  return (
    <span className="flex flex-wrap gap-1.5 pb-1">
      {row.errors_5xx > 0 && (
        <Badge
          icon={AlertCircleIcon}
          tone="text-danger"
          text={`${formatCount(row.errors_5xx)} com falha`}
        />
      )}
      {row.has_n_plus_one && (
        <Badge
          icon={DatabaseIcon}
          tone="text-warning"
          text={`N+1 em ${row.n_plus_one_pct}% dos pedidos`}
        />
      )}
      {refused > 0 && <Badge tone="text-muted" text={`${formatCount(refused)} recusados`} />}
    </span>
  )
}

function Badge({
  icon: Icon,
  tone,
  text
}: {
  icon?: ComponentType<IconProps>
  tone: string
  text: string
}): React.JSX.Element {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-fg/5 px-1.5 py-0.5 text-ds-xs text-normal">
      {Icon && <Icon size={12} className={`shrink-0 ${tone}`} />}
      {text}
    </span>
  )
}
