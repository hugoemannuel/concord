import { StyleSheet, View } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import type { SeatView } from '../api/salinhas'
import { isFree } from '../lib/matches'

/** Os lugares como bolinhas: foto de quem pegou, cheia para "já temos" e tracejada para a vaga livre. */
export function SeatDots({ seats, size = 32 }: { seats: SeatView[]; size?: number }) {
  const filled = seats.filter((s) => !isFree(s)).length
  return (
    <View accessible accessibilityLabel={`${filled} de ${seats.length} lugares preenchidos`} style={styles.row}>
      {seats.map((s) => {
        const key = `${s.side}-${s.position}`
        const box = { width: size, height: size, borderRadius: size / 2 }
        if (s.user_id) return <Avatar key={key} name={s.display_name || 'Jogador'} uri={s.avatar_url} size={size} />
        return <View key={key} testID={s.placeholder ? 'seat-taken' : 'seat-free'} style={[box, s.placeholder ? styles.taken : styles.free]} />
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  taken: { backgroundColor: colors.bgAccent },
  free: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.borderStrong }
})
