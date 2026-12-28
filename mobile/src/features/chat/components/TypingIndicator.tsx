import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { TypingLine } from '../../typingStyle/components/TypingLine'
import type { TypingStyle } from '../lib/typing'

/**
 * "Fulano está digitando…" logo acima do campo. A altura fica reservada mesmo sem ninguém digitando, como no desktop:
 * a linha não cobre a última mensagem nem faz o chat pular quando aparece. O leitor de tela anuncia quando muda.
 * `style`: a animação e a frase de quem digita sozinho.
 */
export function TypingIndicator({ names, style }: { names: string[]; style?: TypingStyle }) {
  return (
    <View testID="digitando" pointerEvents="none" accessibilityLiveRegion="polite" style={styles.bar}>
      {names.length > 0 ? <TypingLine names={names} style={style} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md }
})
