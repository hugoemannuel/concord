import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { triState, type TriState } from '../../lib/channelPermissions'
import { canGrant, Perm, type ChannelOverwrite } from '../../lib/permissions'
import type { PermissionGroup } from '../../lib/permissionCatalog'
import { TriStateButtons } from './TriStateButtons'

interface TargetPermissionsProps {
  groups: PermissionGroup[]
  /** O que eu tenho aqui: só dá para mexer no que eu mesmo posso dar. */
  myPerms: number
  working: ChannelOverwrite | undefined
  busy: boolean
  onSet: (bit: number, state: TriState) => void
}

/** As permissões por grupo, cada uma com negar / herdar / permitir (o ChannelPermissionGroups do desktop). */
export function TargetPermissions({ groups, myPerms, working, busy, onSet }: TargetPermissionsProps) {
  return (
    <View style={styles.groups}>
      {groups.map((group) => (
        <View key={group.title} style={styles.group}>
          <Text accessibilityRole="header" style={styles.title}>
            {group.title}
          </Text>
          <View style={styles.box}>
            {group.permissions.map((p) => {
              const bit = Perm[p.name]
              const allowed = canGrant(myPerms, bit)
              return (
                <View key={p.name} style={[styles.item, !allowed && styles.locked]}>
                  <View style={styles.texts}>
                    <Text style={styles.label}>{p.label}</Text>
                    <Text style={styles.description}>{allowed ? p.description : `${p.description} Você não tem essa permissão neste canal.`}</Text>
                  </View>
                  <TriStateButtons label={p.label} state={triState(working, bit)} disabled={!allowed || busy} onChange={(state) => onSet(bit, state)} />
                </View>
              )
            })}
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  groups: { gap: spacing.xl },
  group: { gap: spacing.sm },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  box: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  item: { gap: spacing.sm, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  locked: { opacity: 0.5 },
  texts: { gap: 2 },
  label: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  description: { color: colors.textMuted, fontSize: fontSize.xs }
})
