import { Ionicons } from '@expo/vector-icons'
import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import type { ServerTheme } from '../../api/serverProfile'
import { lookWarnings } from '../../lib/lookWarnings'

/** Avisa quando as cores escolhidas atrapalham a leitura; sem problema, não aparece nada. */
export function LookWarnings({ theme }: { theme: ServerTheme }) {
  const warnings = useMemo(() => lookWarnings(theme), [theme])
  return (
    <View accessibilityLiveRegion="polite" style={styles.list}>
      {warnings.map((text) => (
        <View key={text} style={styles.warning}>
          <Ionicons name="alert-circle-outline" size={18} color={colors.textWarning} />
          <Text style={styles.text}>{text}</Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  warning: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: veil(0.04) },
  text: { flex: 1, color: colors.textWarning, fontSize: fontSize.sm }
})
