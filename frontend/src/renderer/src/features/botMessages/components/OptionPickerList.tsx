import Avatar from '../../../shared/ui/Avatar'
import { HashIcon } from '../../../shared/ui/icons'
import SuggestionList from '../../../shared/ui/SuggestionList'
import type { PickerKind, PickItem } from '../lib/commandForm'
import type { CommandFormControls } from '../hooks/useCommandForm'

const PLACE = 'absolute bottom-full left-0 right-0 z-10 mb-2'

function ItemMark({ kind, item }: { kind: PickerKind; item: PickItem }): React.JSX.Element | null {
  if (kind === 'user') return <Avatar name={item.label} avatarUrl={item.avatarUrl} size={24} />
  if (kind === 'channel') return <HashIcon size={16} className="shrink-0 text-muted" />
  if (kind === 'choice') return null
  return (
    <span
      aria-hidden="true"
      className="size-3 shrink-0 rounded-full border border-normal"
      style={{ background: item.color ?? 'transparent' }}
    />
  )
}

/** Itens do campo em foco, por cima do formulário (nada corta a lista). */
export default function OptionPickerList({
  controls
}: {
  controls: CommandFormControls
}): React.JSX.Element | null {
  const { picker } = controls
  if (!picker) return null
  if (picker.items.length === 0) {
    return (
      <p
        role="status"
        className={`${PLACE} rounded-lg border border-subtle bg-floating px-3 py-2 text-ds-sm text-muted shadow-2xl`}
      >
        Nada encontrado para “{picker.option.name}”.
      </p>
    )
  }
  return (
    <SuggestionList
      id={controls.listId}
      label={picker.option.name}
      items={picker.items}
      highlight={picker.highlight}
      itemKey={(item) => String(item.value)}
      onPick={controls.pick}
      onHighlight={controls.setHighlight}
      className={`${PLACE} max-h-[min(40dvh,16rem)] overflow-y-auto overscroll-contain`}
      itemClassName="min-h-8 items-center max-md:min-h-11"
    >
      {(item) => (
        <>
          <ItemMark kind={picker.kind} item={item} />
          <span className="min-w-0 truncate font-medium">{item.label}</span>
          {item.detail && <span className="min-w-0 truncate text-ds-xs text-muted">@{item.detail}</span>}
        </>
      )}
    </SuggestionList>
  )
}
