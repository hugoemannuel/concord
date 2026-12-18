import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { startsLabel } from '../lib/matches'

/** Horário e uma segunda informação (vagas livres, confirmados). */
export function MatchMeta({ startsAt, extra }: { startsAt: string; extra: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.item}>
        <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
        <Text style={styles.text}>{startsLabel(startsAt)}</Text>
      </View>
      <View style={styles.item}>
        <Ionicons name="people-outline" size={16} color={colors.textSecondary} />
        <Text style={styles.text}>{extra}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  text: { color: colors.textSecondary, fontSize: fontSize.sm }
})
