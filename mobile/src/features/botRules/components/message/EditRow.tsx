import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'

interface EditRowProps {
  /** O que é: "Cartão", "Botão". */
  kind: string
  title: string
  /** O primeiro erro de dentro: a folha está fechada, e a pessoa precisa saber onde tocar. */
  error?: string
  onPress: () => void
}

/** Uma parte da mensagem (cartão ou botão) que se edita numa folha. */
export function EditRow({ kind, title, error, onPress }: EditRowProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${kind}: ${title}`} accessibilityHint={error} onPress={onPress} style={({ pressed }) => [styles.row, error ? styles.wrong : null, pressed && styles.pressed]}>
      <View style={styles.texts}>
        <Text style={styles.kind}>{kind}</Text>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
      <Ionicons name="create-outline" size={18} color={colors.interactiveNormal} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  wrong: { borderColor: colors.red },
  pressed: { opacity: 0.75 },
  texts: { flex: 1, gap: 2 },
  kind: { color: colors.textMuted, fontSize: fontSize.xs },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  error: { color: colors.textDanger, fontSize: fontSize.xs }
})
