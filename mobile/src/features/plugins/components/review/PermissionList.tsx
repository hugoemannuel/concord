import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Notice } from '../../../team/components/kit/LoadPane'
import { PERMISSION_INFO, type PluginPermission } from '../../lib/permissions'

/** O que o plugin vai poder fazer, em palavras de quem usa. */
export function PermissionList({ permissions }: { permissions: PluginPermission[] }) {
  if (permissions.length === 0) return <Notice>Não pede permissão nenhuma.</Notice>
  return (
    <View style={styles.list}>
      {permissions.map((p) => (
        <View key={p} style={styles.row}>
          <Ionicons name="checkmark" size={16} color={colors.textPositive} />
          <View style={styles.texts}>
            <Text style={styles.title}>{PERMISSION_INFO[p].title}</Text>
            <Text style={styles.detail}>{PERMISSION_INFO[p].description}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  texts: { flex: 1, gap: 2 },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs }
})
