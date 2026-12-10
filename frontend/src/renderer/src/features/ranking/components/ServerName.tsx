import type { ServerRankingEntry } from '../api/serverRanking'
import { HIDDEN_SERVER_NAME } from '../lib/serverRanking'

/** Nome do servidor; oculto em itálico e mais apagado. */
function ServerName({ entry, className = '' }: { entry: ServerRankingEntry; className?: string }): React.JSX.Element {
  return entry.hidden ? (
    <span className={`truncate italic text-secondary ${className}`}>{HIDDEN_SERVER_NAME}</span>
  ) : (
    <span className={`truncate text-strong ${className}`}>{entry.name}</span>
  )
}

export default ServerName
