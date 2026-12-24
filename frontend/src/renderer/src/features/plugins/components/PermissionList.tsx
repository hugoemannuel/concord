import { CheckIcon } from '../../../shared/ui/icons'
import { PERMISSION_INFO, type PluginPermission } from '../lib/permissions'

/** O que o plugin vai poder fazer, em palavras de quem usa. */
export default function PermissionList({ permissions }: { permissions: PluginPermission[] }): React.JSX.Element {
  if (permissions.length === 0) {
    return <p className="text-ds-sm text-muted">Não pede permissão nenhuma.</p>
  }
  return (
    <ul className="flex flex-col gap-3">
      {permissions.map((p) => (
        <li key={p} className="flex gap-3">
          <CheckIcon size={16} className="mt-0.5 shrink-0 text-success" />
          <span className="min-w-0">
            <span className="block text-ds-sm font-medium text-strong">{PERMISSION_INFO[p].title}</span>
            <span className="block text-ds-xs text-muted">{PERMISSION_INFO[p].description}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
