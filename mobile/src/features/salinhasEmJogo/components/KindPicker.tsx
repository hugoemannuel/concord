import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { MatchKind } from '../api/salinhas'

const KINDS: { id: MatchKind; title: string; desc: string }[] = [
  { id: 'vagas', title: 'Completar o time', desc: 'Abro vagas e cada jogador aceita a sua.' },
  { id: 'duelo', title: 'Lançar um desafio', desc: 'Outro servidor aceita e joga contra o nosso.' }
]

/** Vagas ou duelo, como dois cartões de escolha. */
export function KindPicker({ value, onChange }: { value: MatchKind; onChange: (kind: MatchKind) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="O que você quer?" style={styles.group}>
      {KINDS.map((k) => {
        const on = value === k.id
        return (
          <Pressable key={k.id} accessibilityRole="radio" accessibilityLabel={k.title} accessibilityHint={k.desc} accessibilityState={{ checked: on }} onPress={() => onChange(k.id)} style={({ pressed }) => [styles.card, on && styles.on, pressed && styles.pressed]}>
            <Text style={styles.title}>{k.title}</Text>
            <Text style={styles.desc}>{k.desc}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  card: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.borderSubtle, backgroundColor: colors.bgPrimary },
  on: { borderColor: colors.textStrong, backgroundColor: veil(0.1) },
  pressed: { opacity: 0.7 },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  desc: { color: colors.textSecondary, fontSize: fontSize.xs }
})
