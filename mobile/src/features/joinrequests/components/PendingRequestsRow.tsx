import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { pendingLabel } from '../lib/pendingLabel'
import { usePendingCountsStore } from '../store/pendingCountsStore'

/** Topo da lista de canais: há gente esperando para entrar; abre a tela de responder. Some sem pedidos. */
export function PendingRequestsRow({ serverId }: { serverId: string }) {
  const router = useRouter()
  const count = usePendingCountsStore((s) => s.counts[serverId] ?? 0)
  if (count === 0) return null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${pendingLabel(count)}, ver`}
      onPress={() => router.push({ pathname: '/servidor/[serverId]/configuracoes/[secao]', params: { serverId, secao: 'join-requests' } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Ionicons name="person-add" size={18} color={colors.textDanger} />
      <Text numberOfLines={1} style={styles.text}>
        {pendingLabel(count)}
      </Text>
      <Text style={styles.see}>Ver</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(218,62,68,0.4)', backgroundColor: 'rgba(218,62,68,0.1)' },
  pressed: { backgroundColor: 'rgba(218,62,68,0.2)' },
  text: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  see: { color: colors.textMuted, fontSize: fontSize.xs }
})
