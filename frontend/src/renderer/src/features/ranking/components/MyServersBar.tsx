import ServerIcon from '../../../shared/ui/ServerIcon'
import type { MyServerRank } from '../api/serverRanking'
import { mineText } from '../lib/serverRanking'

/** Pé da aba Servidores: a posição de cada servidor meu que entra no rank. */
function MyServersBar({ mine }: { mine: MyServerRank[] }): React.JSX.Element | null {
  if (mine.length === 0) return null
  return (
    <div role="status" className="flex shrink-0 items-center gap-3 overflow-x-auto border-t border-subtle bg-secondary px-4 py-3">
      <span className="shrink-0 text-ds-xs font-semibold text-muted">Seus servidores</span>
      <ul className="flex min-w-0 items-center gap-2">
        {mine.map((m) => (
          <li key={m.server_id} className="flex shrink-0 items-center gap-2 rounded-full bg-fg/5 py-1 pr-3 pl-1 text-ds-sm text-strong">
            <ServerIcon name={m.name} iconUrl={m.icon_url} size="sm" shape="md" />
            {mineText(m)}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default MyServersBar
