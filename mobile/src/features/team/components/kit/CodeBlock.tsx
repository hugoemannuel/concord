import { ScrollView, StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'

/** Texto de programa numa caixa que rola para os dois lados, sem quebrar as linhas. */
export function CodeBlock({ label, text }: { label: string; text: string }) {
  return (
    <ScrollView nestedScrollEnabled style={styles.box} accessibilityLabel={label}>
      <ScrollView horizontal nestedScrollEnabled contentContainerStyle={styles.inner}>
        <Text selectable style={styles.text}>
          {text}
        </Text>
      </ScrollView>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  box: { maxHeight: 360, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput },
  inner: { padding: spacing.md },
  text: { color: colors.textNormal, fontFamily: 'monospace', fontSize: fontSize.xs }
})
