import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { openLink } from '../../bots/lib/openLink'
import { emojiName, type ButtonView, type LinkView } from '../lib/componentView'
import { ComponentEmojiMark } from './ComponentEmojiMark'

const BACKGROUND: Record<ButtonView['style'], string> = { 1: colors.brand, 2: colors.bgAccent, 3: colors.greenStrong, 4: colors.redStrong }

/** Botão de bot (estilos 1 a 4). Esperando a resposta, mostra a rodinha no lugar do emoji. */
export function BotButton({ view, waiting, onPress }: { view: ButtonView; waiting: boolean; onPress: () => void }) {
  const inactive = view.disabled || waiting
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={emojiName(view) ?? view.label}
      accessibilityState={{ disabled: inactive, busy: waiting }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: BACKGROUND[view.style] }, pressed && styles.pressed, inactive && styles.inactive]}
    >
      {waiting ? <ActivityIndicator size="small" color={colors.textStrong} /> : <ComponentEmojiMark emoji={view.emoji} />}
      {view.label ? <Text style={styles.label}>{view.label}</Text> : null}
    </Pressable>
  )
}

/** Botão de link (estilo 5): abre no navegador, sem passar pelo bot. */
export function BotLink({ view }: { view: LinkView }) {
  const { href } = view
  const inactive = view.disabled || !href
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={emojiName(view) ?? view.label}
      accessibilityHint={href ? `Abre ${new URL(href).host}` : undefined}
      accessibilityState={{ disabled: inactive }}
      disabled={inactive}
      onPress={() => href && openLink(href)}
      style={({ pressed }) => [styles.button, styles.link, pressed && styles.pressed, inactive && styles.inactive]}
    >
      <ComponentEmojiMark emoji={view.emoji} />
      {view.label ? <Text style={styles.label}>{view.label}</Text> : null}
      <Ionicons name="open-outline" size={16} color={colors.textStrong} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  // Rótulo comprido quebra a linha em vez de estourar a tela.
  button: { maxWidth: '100%', minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs, borderRadius: radius.md },
  link: { backgroundColor: colors.bgAccent },
  label: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  pressed: { opacity: 0.8 },
  inactive: { opacity: 0.5 }
})
