import { AlertCircleIcon, CheckIcon } from '../../../shared/ui/icons'
import Switch from '../../../shared/ui/Switch'
import { togglePermission, type PermissionLine } from '../lib/botPermissions'

/** As permissões em frases, cada uma com o interruptor para tirar. */
export default function PermissionLines({
  lines,
  off,
  onChange
}: {
  lines: PermissionLine[]
  /** As que a pessoa tirou. */
  off: number
  onChange: (off: number) => void
}): React.JSX.Element {
  if (lines.length === 0) return <p className="text-ds-sm text-muted">Nenhuma permissão especial.</p>
  return (
    <ul className="flex flex-col gap-3">
      {lines.map((l) => (
        <li key={l.name} className="flex items-start gap-3">
          {l.strong ? (
            <AlertCircleIcon size={16} className="mt-0.5 shrink-0 text-warning" />
          ) : (
            <CheckIcon size={16} className="mt-0.5 shrink-0 text-success" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-ds-sm font-medium text-strong">{l.label}</span>
            <span className="block text-ds-xs text-muted">{l.description}</span>
          </span>
          <Switch
            checked={(off & l.bit) === 0}
            label={l.label}
            onChange={() => onChange(togglePermission(off, l.bit))}
          />
        </li>
      ))}
    </ul>
  )
}
