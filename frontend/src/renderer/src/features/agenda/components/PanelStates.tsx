import type { ComponentType, ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import type { IconProps } from '../../../shared/ui/icons'
import { PinnedListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { useAgendaStore } from '../store/agendaStore'

interface PanelStatesProps {
  count: number
  icon: ComponentType<IconProps>
  emptyTitle: string
  emptyText: string
  children: ReactNode
}

/** Carregando, erro, vazio ou a lista: o mesmo nos lembretes e nas agendadas. */
export function PanelBody({
  loaded,
  failed,
  count,
  icon: Icon,
  emptyTitle,
  emptyText,
  children
}: PanelStatesProps & { loaded: boolean; failed: boolean }): React.JSX.Element {
  if (count > 0) return <>{children}</>
  if (failed) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="text-ds-sm text-secondary">Não foi possível carregar a lista.</p>
        <Button variant="secondary" size="sm" onClick={() => void useAgendaStore.getState().load()}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (!loaded) return <PinnedListSkeleton />
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-fg/5 text-muted">
        <Icon size={24} />
      </span>
      <p className="text-ds-sm font-medium text-normal">{emptyTitle}</p>
      <p className="mt-1 max-w-sm text-ds-xs text-muted">{emptyText}</p>
    </div>
  )
}

/** PanelBody com o estado da agenda. */
export default function PanelStates(props: PanelStatesProps): React.JSX.Element {
  const loaded = useAgendaStore((s) => s.loaded)
  const failed = useAgendaStore((s) => s.failed)
  return <PanelBody loaded={loaded} failed={failed} {...props} />
}
