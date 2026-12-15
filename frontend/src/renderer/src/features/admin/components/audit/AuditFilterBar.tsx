import { useId } from 'react'
import type { AuditFilters } from '../../api/admin'
import { actionOptionLabel, actorLabel } from '../../lib/auditLabels'

/** Os seletores da auditoria: pessoa do time e tipo de ação ("" = todos). */
export function AuditFilterBar({
  filters,
  actor,
  action,
  onActor,
  onAction
}: {
  /** Null enquanto os seletores não carregaram (ficam só com "Todos"). */
  filters: AuditFilters | null
  actor: string
  action: string
  onActor: (id: string) => void
  onAction: (action: string) => void
}): React.JSX.Element {
  const actorId = useId()
  const actionId = useId()
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor={actorId} className="text-ds-sm font-medium text-normal">
          Pessoa do time
        </label>
        <select
          id={actorId}
          value={actor}
          className="glass-input"
          onChange={(e) => onActor(e.target.value)}
        >
          <option value="">Todas</option>
          {filters?.actors?.map((p) => (
            <option key={p.id} value={p.id}>
              {actorLabel(p)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor={actionId} className="text-ds-sm font-medium text-normal">
          Ação
        </label>
        <select
          id={actionId}
          value={action}
          className="glass-input"
          onChange={(e) => onAction(e.target.value)}
        >
          <option value="">Todas</option>
          {filters?.actions?.map((a) => (
            <option key={a} value={a}>
              {actionOptionLabel(a)}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
