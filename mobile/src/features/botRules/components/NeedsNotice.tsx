import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { spacing } from '../../../shared/theme/tokens'
import { useBusy } from '../../bots/hooks/useBusy'
import type { BotRule } from '../api/rules'
import type { BotPlace } from '../hooks/useBotPlace'
import { needsOf } from '../lib/needs'
import { Notice } from './Notice'

/** O que falta para estas regras funcionarem, com o botão que resolve. */
export function NeedsNotice({ rules, place }: { rules: BotRule[]; place: BotPlace }) {
  const { busy, run } = useBusy()
  const needs = needsOf(rules, place.access, place.places)
  if (needs.length === 0) return null
  return (
    <View accessibilityLabel="Falta para funcionar" style={styles.list}>
      {needs.map((need) => (
        <Notice
          key={need.id}
          text={need.text}
          action={{
            title: need.fix,
            busy,
            onPress: () =>
              void run(async () => {
                await place.fix(need.id, rules)
                showToast('Pronto, resolvido.')
              })
          }}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({ list: { gap: spacing.sm } })
