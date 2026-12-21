import Input from '../../../shared/ui/Input'
import Switch from '../../../shared/ui/Switch'
import type { Role } from '../lib/permissions'
import type { RoleDraft, RoleEdits } from '../lib/roleEdits'
import RoleColorField from './RoleColorField'
import RoleIconField from './RoleIconField'

/**
 * Aba "Exibição" do editor de cargo: nome, cor, ícone, grupo próprio na
 * lista de membros e se qualquer pessoa pode mencionar o cargo.
 */
export default function RoleDisplayTab({
  serverId,
  role,
  draft,
  onChange
}: {
  serverId: string
  role: Role
  draft: RoleDraft
  onChange: <K extends keyof RoleEdits>(field: K, value: RoleEdits[K]) => void
}): React.JSX.Element {
  return (
    <div className="space-y-6">
      <Input
        label="Nome do cargo"
        value={draft.name}
        maxLength={32}
        disabled={!!role.is_system}
        onChange={(e) => onChange('name', e.target.value)}
      />

      <RoleColorField draft={draft} onChange={onChange} />

      <RoleIconField serverId={serverId} role={role} />

      {!role.is_system && (
        <div className="flex items-center justify-between gap-4 rounded-lg border border-subtle bg-fg/3 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-strong">Exibir membros separadamente</p>
            <p className="text-xs text-gray-400">
              Quem está online com este cargo ganha um grupo próprio na lista de membros.
            </p>
          </div>
          <Switch
            checked={draft.hoist}
            label="Exibir membros separadamente"
            onChange={(v) => onChange('hoist', v)}
          />
        </div>
      )}

      {!role.is_system && (
        <div className="flex items-center justify-between gap-4 rounded-lg border border-subtle bg-fg/3 px-4 py-3">
          <p className="text-ds-sm font-semibold text-strong">
            Permitir que qualquer pessoa mencione este cargo
          </p>
          <Switch
            checked={draft.mentionable}
            label="Permitir que qualquer pessoa mencione este cargo"
            onChange={(v) => onChange('mentionable', v)}
          />
        </div>
      )}
    </div>
  )
}
