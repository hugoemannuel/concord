import type { ReactNode } from 'react'
import { useServerCardStore } from '../../serverprofile/store/serverCardStore'
import type { ServerRankingEntry } from '../api/serverRanking'

/** Ícone e nome do servidor: um botão que abre o "Perfil do servidor"; oculto não abre nada. */
function ServerIdentity({ entry, className, children }: { entry: ServerRankingEntry; className: string; children: ReactNode }): React.JSX.Element {
  if (entry.hidden || !entry.server_id) return <span className={className}>{children}</span>
  return (
    <button
      type="button"
      onClick={() => useServerCardStore.getState().open(entry.server_id, { name: entry.name, iconUrl: entry.icon_url })}
      aria-label={`Abrir o perfil de ${entry.name}`}
      className={`cursor-pointer rounded-lg text-left transition-colors hover:bg-fg/5 focus-ring ${className}`}
    >
      {children}
    </button>
  )
}

export default ServerIdentity
