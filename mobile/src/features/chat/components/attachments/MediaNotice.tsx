import { StyleSheet, Text, View, type DimensionValue } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'

interface MediaNoticeProps {
  text: string
  size?: DimensionValue
  width?: DimensionValue
  height?: DimensionValue
}

/** O aviso tracejado no lugar de uma mídia que não dá para mostrar, do tamanho que ela teria. */
export function MediaNotice({ text, size, width = size, height = size }: MediaNoticeProps) {
  return (
    <View style={[styles.box, { width, height }]}>
      <Text style={styles.text}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { maxWidth: '100%', marginVertical: spacing.xs, padding: spacing.sm, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderNormal, backgroundColor: veil(0.05) },
  text: { color: colors.textFaint, fontSize: fontSize.xs, textAlign: 'center' }
})
