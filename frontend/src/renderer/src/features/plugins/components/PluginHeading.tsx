import type { ReactNode } from 'react'
import type { Plugin } from '../api/plugins'
import { pluginIcon } from '../lib/pluginIcon'
import UnverifiedBadge from './UnverifiedBadge'

/** Ícone, nome, autor e descrição de um plugin; `children` vai depois do nome (selos). */
export default function PluginHeading({
  plugin,
  children
}: {
  plugin: Pick<Plugin, 'name' | 'description' | 'icon' | 'author_username' | 'source' | 'status'>
  children?: ReactNode
}): React.JSX.Element {
  const Icon = pluginIcon(plugin.icon)
  return (
    <div className="flex min-w-0 flex-1 items-start gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand">
        <Icon size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <p className="min-w-0 break-words text-ds-sm font-semibold text-strong">{plugin.name}</p>
          {children ?? <UnverifiedBadge plugin={plugin} />}
        </div>
        <p className="break-words text-ds-xs text-secondary">{plugin.description}</p>
        <p className="truncate text-ds-xs text-muted">por @{plugin.author_username}</p>
      </div>
    </div>
  )
}
