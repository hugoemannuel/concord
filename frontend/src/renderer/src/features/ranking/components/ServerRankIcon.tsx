import ServerIcon from '../../../shared/ui/ServerIcon'
import { EyeOffIcon } from '../../../shared/ui/icons'
import type { ServerRankingEntry } from '../api/serverRanking'

/** Ícone do servidor no rank; oculto vira um olho riscado (sem imagem nem inicial). */
function ServerRankIcon({ entry, size }: { entry: ServerRankingEntry; size: number }): React.JSX.Element {
  if (entry.hidden) {
    return (
      <span
        className="flex shrink-0 items-center justify-center rounded-xl bg-accent text-muted"
        style={{ width: size, height: size }}
      >
        <EyeOffIcon className="size-1/2" />
      </span>
    )
  }
  return <ServerIcon name={entry.name} iconUrl={entry.icon_url} size={size} shape="xl" lazy />
}

export default ServerRankIcon
