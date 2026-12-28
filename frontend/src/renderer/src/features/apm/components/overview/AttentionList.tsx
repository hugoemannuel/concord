import type { AttentionItem } from '../../api/apmTypes'
import { attentionSubject, attentionText } from '../../lib/attention'
import type { ApmView } from '../../lib/apmUrl'
import { AlertCircleIcon, CheckIcon, ChevronRightIcon } from '../../../../shared/ui/icons'

/** O que arrumar primeiro: o mais urgente em cima, com o motivo e o caminho até o detalhe. */
export function AttentionList({
  items,
  onOpen
}: {
  items: AttentionItem[]
  onOpen: (view: ApmView, item: string) => void
}): React.JSX.Element {
  if (items.length === 0) {
    return (
      <p className="flex items-center gap-2 rounded-lg bg-surface p-3 text-ds-sm text-normal">
        <CheckIcon size={16} className="shrink-0 text-success" />
        Nada fora do normal neste período.
      </p>
    )
  }
  return (
    <ol className="flex flex-col divide-y divide-subtle rounded-lg bg-surface">
      {items.map((item) => (
        <AttentionRow
          key={`${item.kind}:${attentionText(item).item}`}
          item={item}
          onOpen={onOpen}
        />
      ))}
    </ol>
  )
}

function AttentionRow({
  item,
  onOpen
}: {
  item: AttentionItem
  onOpen: (view: ApmView, item: string) => void
}): React.JSX.Element {
  const { title, reason, view, item: id } = attentionText(item)
  const urgent = item.severity === 'alta'
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(view, id)}
        className="focus-ring flex w-full cursor-pointer items-start gap-3 rounded p-3 text-left transition-colors hover:bg-hover"
      >
        <AlertCircleIcon
          size={20}
          className={`shrink-0 ${urgent ? 'text-danger' : 'text-warning'}`}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-baseline gap-x-2 text-ds-sm">
            <span className="font-semibold text-strong">{title}</span>
            {urgent && <span className="text-ds-xs font-medium text-danger">Urgente</span>}
          </span>
          <span className="font-mono text-ds-xs break-words text-normal">
            {attentionSubject(item)}
          </span>
          <span className="text-ds-sm text-secondary">{reason}</span>
        </span>
        <ChevronRightIcon size={16} className="mt-0.5 shrink-0 text-muted" />
      </button>
    </li>
  )
}
