import SectionHeader from '../../../shared/ui/SectionHeader'
import type { Permission } from '../api/authorization'

/** As permissões que um programa (ou um token) vai ter, para marcar uma a uma. */
export default function PermissionPicker({
  title,
  permissions,
  granted,
  disabled = false,
  emptyHint,
  onToggle
}: {
  title: string
  permissions: Permission[]
  granted: string[]
  disabled?: boolean
  /** O que dizer quando não há nenhuma marcada. */
  emptyHint: string
  onToggle: (id: string) => void
}): React.JSX.Element {
  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <SectionHeader as="legend" className="mb-1">
        {title}
      </SectionHeader>
      {permissions.map(({ id, summary }) => (
        <label
          key={id}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-ds-sm text-normal hover:bg-fg/5"
        >
          <input
            type="checkbox"
            checked={granted.includes(id)}
            disabled={disabled}
            onChange={() => onToggle(id)}
            className="size-5 shrink-0 cursor-pointer accent-brand"
          />
          <span className="min-w-0 break-words">{summary}</span>
        </label>
      ))}
      <p role="status" className="px-2 text-ds-sm text-warning">
        {granted.length === 0 && emptyHint}
      </p>
    </fieldset>
  )
}
