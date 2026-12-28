import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import {
  limitText,
  SERVER_XP_EXCLUSIONS,
  SERVER_XP_NOTE,
  SERVER_XP_RULES,
  serverLevelCost,
  xpText,
  type ServerXpRule
} from '../lib/serverXpRules'

function RuleRow({ rule }: { rule: ServerXpRule }) {
  const limit = rule.once ? limitText(rule) : `limite de ${limitText(rule)} XP por dia`
  return (
    <View accessible accessibilityLabel={`${rule.label}: ${xpText(rule)}, ${limit}`} style={styles.row}>
      <Text style={[styles.text, styles.label]}>{rule.label}</Text>
      <Text style={styles.value}>{xpText(rule)}</Text>
      <Text style={styles.limit}>{limitText(rule)}</Text>
    </View>
  )
}

/** Como o servidor ganha XP: o que cada pessoa soma, com o valor e o limite por dia, e o que não conta. */
export function ServerXpRules({ level }: { level: number }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        Como o servidor ganha XP
      </Text>
      {/* O cabeçalho da tabela é só visual: cada linha já é lida inteira. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.head}>
        <Text style={[styles.small, styles.label]}>O que cada pessoa faz</Text>
        <Text style={[styles.small, styles.right]}>XP</Text>
        <Text style={[styles.small, styles.limit]}>Limite por dia</Text>
      </View>
      {SERVER_XP_RULES.map((rule) => (
        <RuleRow key={rule.source} rule={rule} />
      ))}
      <Text style={styles.small}>{SERVER_XP_NOTE}</Text>
      <Text accessibilityRole="header" style={styles.title}>
        O que não conta
      </Text>
      {SERVER_XP_EXCLUSIONS.map((text) => (
        <Text key={text} style={styles.small}>
          {`• ${text}`}
        </Text>
      ))}
      <Text style={styles.small}>{serverLevelCost(level)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  small: { color: colors.textMuted, fontSize: fontSize.xs },
  label: { flex: 1, minWidth: 0 },
  right: { textAlign: 'right' },
  value: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600', textAlign: 'right' },
  limit: { width: 84, color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'right' }
})
