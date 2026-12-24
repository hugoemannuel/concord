import { StyleSheet, View } from 'react-native'
import { colors, spacing } from '../../../shared/theme/tokens'
import { TypingLine } from '../../typingStyle/components/TypingLine'
import type { TypingStyle } from '../lib/typing'

/**
 * "Fulano está digitando…" logo acima do campo. Fica por cima do fim da lista (não empurra o chat), e o leitor de
 * tela anuncia quando muda. `style`: a animação e a frase de quem digita sozinho.
 */
export function TypingIndicator({ names, style }: { names: string[]; style?: TypingStyle }) {
  return (
    <View pointerEvents="none" style={styles.anchor}>
      {names.length > 0 ? (
        <View accessibilityLiveRegion="polite" style={styles.bar}>
          <TypingLine names={names} style={style} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  anchor: { height: 0, zIndex: 1 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.bgPrimary
  }
})
