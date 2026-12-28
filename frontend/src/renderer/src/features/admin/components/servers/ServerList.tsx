import ServerIcon from '../../../../shared/ui/ServerIcon'
import type { ServerRow } from '../../api/admin'
import { levelLabel } from '../../lib/accounts'
import { dateLabel, plural } from '../../lib/format'
import { serverRowId } from '../../lib/rowIds'
import { serverMarkers } from '../../lib/serverActions'
import { Markers } from '../Markers'

/** Os servidores da busca; clicar abre o detalhe. */
export function ServerList({
  servers,
  selected,
  onOpen
}: {
  servers: ServerRow[]
  selected: string | null
  onOpen: (id: string) => void
}): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-1">
      {servers.map((s) => (
        <li key={s.id}>
          <button
            id={serverRowId(s.id)}
            type="button"
            onClick={() => onOpen(s.id)}
            aria-current={s.id === selected || undefined}
            className={`focus-ring flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-fg/5 ${
              s.id === selected ? 'bg-fg/10' : ''
            }`}
          >
            <ServerIcon name={s.name} iconUrl={s.icon_url} size="md" lazy />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-ds-sm font-medium text-strong">{s.name}</span>
              <span className="truncate text-ds-xs text-muted">
                {[
                  `@${s.owner.username}`,
                  plural(s.members, 'membro', 'membros'),
                  levelLabel(s.level),
                  `criado em ${dateLabel(s.created_at)}`
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <Markers items={serverMarkers(s)} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
