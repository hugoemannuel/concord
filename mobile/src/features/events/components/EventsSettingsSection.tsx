import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import type { RoleSetting } from '../api/events'
import { useEventAccess } from '../hooks/useEventAccess'
import { useRoleSettings } from '../hooks/useRoleSettings'
import { ROLE_ACTIONS, type RoleAction } from '../lib/roleSettings'

function RoleCard({ role, isOwner, saving, onToggle }: { role: RoleSetting; isOwner: boolean; saving: boolean; onToggle: (action: RoleAction, value: boolean) => void }) {
  return (
    <View accessibilityLabel={role.name} style={styles.card}>
      <Text accessibilityRole="header" style={styles.name}>
        {role.name}
      </Text>
      {ROLE_ACTIONS.map((a) => (
        <SwitchRow key={a.key} title={a.label} value={role[a.key]} disabled={saving || Boolean(a.ownerOnly && !isOwner)} onChange={(value) => onToggle(a.key, value)} />
      ))}
    </View>
  )
}

/**
 * Configurações do servidor, seção Eventos: o dono (e os cargos a que ele deu
 * "Configurar eventos") escolhe o que cada cargo faz com os eventos.
 */
export function EventsSettingsSection({ serverId }: { serverId: string }) {
  const { roles, error, saving, toggle, reload } = useRoleSettings(serverId)
  const isOwner = Boolean(useEventAccess(serverId)?.owner)
  if (!roles) return error ? <LoadFailed text={error} onRetry={reload} /> : <ActivityIndicator accessibilityLabel="Carregando cargos" color={colors.textMuted} />
  return (
    <View style={styles.section}>
      <Text style={styles.text}>Escolha o que cada cargo pode fazer com os eventos. Vale para todos os eventos do servidor; o dono do servidor sempre pode tudo.</Text>
      {isOwner ? null : <Text style={styles.muted}>Só o dono do servidor liga ou desliga Configurar eventos.</Text>}
      {error ? <Banner message={error} /> : null}
      {roles.length === 0 ? <Text style={styles.muted}>Este servidor ainda não tem cargos. Crie cargos na seção Cargos para liberar os eventos para eles.</Text> : null}
      {roles.map((r) => (
        <RoleCard key={r.role_id} role={r} isOwner={isOwner} saving={saving} onToggle={(action, value) => void toggle(r.role_id, action, value)} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  text: { color: colors.textSecondary, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  card: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' }
})
