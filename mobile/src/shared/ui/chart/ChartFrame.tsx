import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../theme/tokens'

/** Cores das séries (as mesmas do desktop, --viz-1 e --viz-2). */
export const VIZ = { 1: '#3987e5', 2: '#d95926' } as const

/** A moldura de um gráfico: título, o valor do ponto tocado (ou o teto) e o desenho. */
export function ChartFrame({ title, caption, children }: { title: string; caption: string; children: ReactNode }) {
  return (
    <View style={styles.frame}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.caption}>{caption}</Text>
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  frame: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  head: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  caption: { color: colors.textMuted, fontSize: fontSize.sm }
})
