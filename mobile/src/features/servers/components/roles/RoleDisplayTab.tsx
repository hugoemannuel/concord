import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Input } from '../../../../shared/ui/Input'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import type { Role } from '../../lib/permissions'
import { AUTO_ASSIGN_COPY, autoAssignFieldState } from '../../lib/roleAutoAssign'
import type { RoleDraft } from '../../lib/roleEdits'
import { RoleColorField, type RoleChange } from './RoleColorField'
import { RoleIconField } from './RoleIconField'

/** Aba "Exibição": nome, cor, ícone, grupo próprio, menção livre e atribuição automática. */
export function RoleDisplayTab({ serverId, role, draft, onChange, disabled, canAdmin }: { serverId: string; role: Role; draft: RoleDraft; onChange: RoleChange; disabled: boolean; canAdmin: boolean }) {
  const autoAssign = autoAssignFieldState({
    role,
    draftPermissions: draft.permissions,
    canAdmin,
    manageable: !disabled
  })
  const autoDescription = autoAssign.reason
    ? `${AUTO_ASSIGN_COPY.description} ${autoAssign.reason}`
    : AUTO_ASSIGN_COPY.description

  return (
    <View style={styles.tab} pointerEvents={disabled ? 'none' : 'auto'}>
      <Input label="Nome do cargo" value={draft.name} maxLength={32} editable={!disabled && !role.is_system} onChangeText={(v) => onChange('name', v)} />
      <RoleColorField draft={draft} onChange={onChange} />
      <RoleIconField serverId={serverId} role={role} disabled={disabled} />
      {role.is_system ? null : (
        <>
          <SwitchRow title="Exibir membros separadamente" description="Quem está online com este cargo ganha um grupo próprio na lista de membros." value={draft.hoist} onChange={(v) => onChange('hoist', v)} disabled={disabled} />
          <SwitchRow title="Permitir que qualquer pessoa mencione este cargo" value={draft.mentionable} onChange={(v) => onChange('mentionable', v)} disabled={disabled} />
        </>
      )}
      {autoAssign.visible ? (
        <SwitchRow title={AUTO_ASSIGN_COPY.label} description={autoDescription} value={draft.autoAssign} onChange={(v) => onChange('autoAssign', v)} disabled={disabled || autoAssign.disabled} />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({ tab: { gap: spacing.lg } })
