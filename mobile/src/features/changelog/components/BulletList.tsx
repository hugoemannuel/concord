import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'

/** As notas de uma versão, uma por linha. */
export function BulletList({ items }: { items: string[] }) {
  return items.map((text, i) => (
    <View key={i} style={styles.row}>
      <Text style={styles.text}>•</Text>
      <Text style={[styles.text, styles.grow]}>{text}</Text>
    </View>
  ))
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  grow: { flex: 1 }
})
