import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Input } from '../../../../shared/ui/Input'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import type { Role } from '../../lib/permissions'
import type { RoleDraft } from '../../lib/roleEdits'
import { RoleColorField, type RoleChange } from './RoleColorField'
import { RoleIconField } from './RoleIconField'

/** Aba "Exibição": nome, cor, ícone, grupo próprio na lista de membros e se qualquer pessoa pode mencionar. */
export function RoleDisplayTab({ serverId, role, draft, onChange, disabled }: { serverId: string; role: Role; draft: RoleDraft; onChange: RoleChange; disabled: boolean }) {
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
    </View>
  )
}

const styles = StyleSheet.create({ tab: { gap: spacing.lg } })
