import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import IconButton from '../../../shared/ui/IconButton'
import { PlusIcon } from '../../../shared/ui/icons'
import { useOpenMatches } from '../hooks/useOpenMatches'
import { matchPath, SALINHAS_PATH } from '../lib/matches'
import { serverMatchRows, type ServerMatchRow } from '../lib/serverMatches'
import { usePublishMatchStore } from '../store/publishMatchStore'

/** A seção sem dados (testável sem store). Some quando não há partida. */
export function ServerMatchesView({ rows, onPublish }: { rows: ServerMatchRow[]; onPublish: () => void }): React.JSX.Element | null {
  if (rows.length === 0) return null
  return (
    <section aria-label="Salinhas em Jogo" className="mb-3 flex flex-col gap-0.5">
      <div className="flex items-center gap-1 px-2 pb-1">
        <h3 className="flex-1 text-ds-xxs font-bold uppercase tracking-wide text-link">Salinhas em Jogo</h3>
        <IconButton icon={PlusIcon} label="Publicar partida" size="xs" onClick={onPublish} />
      </div>
      {rows.map((row) => (
        <Link
          key={row.id}
          to={matchPath(row.id)}
          className="focus-ring flex min-h-11 items-center gap-2 rounded-md px-2 py-1 text-muted hover:bg-fg/10 hover:text-normal"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-ds-sm font-medium text-normal">{row.title}</span>
            <span className="truncate text-ds-xs text-muted">{row.sub}</span>
          </span>
          {row.tag && <span className="shrink-0 rounded bg-brand/20 px-1.5 py-px text-ds-xxs font-bold text-link">{row.tag}</span>}
        </Link>
      ))}
      <Link to={SALINHAS_PATH} className="focus-ring rounded-md px-2 py-1 text-ds-xs font-semibold text-link hover:underline">
        Ver todas as partidas
      </Link>
    </section>
  )
}

/** "Salinhas em Jogo" no topo da lista de canais: as partidas que importam para este servidor. */
function ServerMatchesSection({ serverId }: { serverId: string }): React.JSX.Element | null {
  const lists = useOpenMatches()
  const rows = useMemo(() => serverMatchRows(lists, serverId), [lists, serverId])
  const open = usePublishMatchStore((s) => s.open)
  return <ServerMatchesView rows={rows} onPublish={() => open(serverId)} />
}

export default ServerMatchesSection
