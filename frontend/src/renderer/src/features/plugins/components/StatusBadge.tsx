import type { Plugin } from '../api/plugins'
import { pluginStatus, type StatusTone } from '../lib/pluginStatus'

const TONES: Record<StatusTone, string> = {
  muted: 'bg-fg/10 text-secondary',
  warning: 'bg-warning/15 text-warning',
  success: 'bg-success/15 text-success',
  danger: 'bg-danger/15 text-danger'
}

/** Em que pé o plugin está, para o autor e para o time. */
export default function StatusBadge({ plugin }: { plugin: Pick<Plugin, 'status' | 'link_enabled'> }): React.JSX.Element {
  const { label, tone } = pluginStatus(plugin)
  return (
    <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-ds-xxs font-semibold ${TONES[tone]}`}>
      {label}
    </span>
  )
}
