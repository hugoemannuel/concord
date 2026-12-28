import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import type { BotRule } from '../../api/rules'
import { actionsPhrase, triggerPhrase } from '../../lib/phrase'
import type { Places } from '../../lib/places'

interface RulePhraseProps {
  rule: BotRule
  /** Todas: o nome do botão está na mensagem de outra regra. */
  rules: BotRule[]
  places: Places | null
}

/** A frase inteira, para o leitor de tela. */
export const ruleText = ({ rule, rules, places }: RulePhraseProps): string => `${triggerPhrase(rule.trigger, rules)}, ${actionsPhrase(rule.actions, places)}`

/** "Quando alguém entrar > mande uma mensagem em #geral". */
export function RulePhrase(props: RulePhraseProps) {
  const { rule, rules, places } = props
  return (
    <Text accessibilityLabel={ruleText(props)} style={styles.text}>
      <Text style={styles.trigger}>{triggerPhrase(rule.trigger, rules)}</Text> <Ionicons name="chevron-forward" size={13} color={colors.textMuted} /> {actionsPhrase(rule.actions, places)}
    </Text>
  )
}

const styles = StyleSheet.create({
  text: { flexShrink: 1, color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  trigger: { color: colors.textStrong, fontWeight: '600' }
})
