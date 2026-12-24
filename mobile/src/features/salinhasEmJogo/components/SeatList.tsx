import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import type { SeatView } from '../api/salinhas'

function seatName(s: SeatView, me: string | null): string {
  if (s.user_id) return s.user_id === me ? `${s.display_name || 'Você'} (você)` : s.display_name || 'Jogador'
  return s.placeholder ? 'Já está na call' : 'Vaga livre'
}

/** Os lugares de um lado com nome (tela da partida). */
export function SeatList({ seats, me }: { seats: SeatView[]; me: string | null }) {
  return (
    <View style={styles.list}>
      {seats.map((s) => (
        <View key={`${s.side}-${s.position}`} style={[styles.row, me !== null && s.user_id === me && styles.mine]}>
          {s.user_id ? <Avatar name={s.display_name || 'Jogador'} uri={s.avatar_url} size={32} /> : <View style={[styles.dot, s.placeholder ? styles.taken : styles.free]} />}
          <Text numberOfLines={1} style={[styles.name, !s.user_id && styles.muted]}>
            {seatName(s, me)}
          </Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  mine: { backgroundColor: colors.bgAccent },
  dot: { width: 32, height: 32, borderRadius: 16 },
  taken: { backgroundColor: colors.bgAccent },
  free: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.borderStrong },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600' },
  muted: { color: colors.textMuted, fontWeight: '400' }
})
