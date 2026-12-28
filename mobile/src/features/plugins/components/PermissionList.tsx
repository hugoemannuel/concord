import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { PERMISSION_INFO, type PluginPermission } from '../lib/permissions'

/** O que o plugin vai poder fazer, em palavras de quem usa. */
export function PermissionList({ permissions }: { permissions: PluginPermission[] }) {
  if (permissions.length === 0) return <Text style={styles.none}>Não pede permissão nenhuma.</Text>
  return (
    <View style={styles.list}>
      {permissions.map((p) => (
        <View key={p} accessible style={styles.row}>
          <Ionicons name="checkmark" size={18} color={colors.textPositive} />
          <View style={styles.texts}>
            <Text style={styles.title}>{PERMISSION_INFO[p].title}</Text>
            <Text style={styles.description}>{PERMISSION_INFO[p].description}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  none: { color: colors.textMuted, fontSize: fontSize.sm },
  list: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  texts: { flex: 1, gap: 2 },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  description: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 18 }
})
