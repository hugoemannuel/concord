import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { EmojiPickerSheet } from '../../../chat/components/EmojiPickerSheet'
import { ReactionEmoji } from '../../../chat/components/ReactionEmoji'
import { emojiWord } from '../../lib/phrase'
import { FieldNotes } from './FieldNotes'

interface EmojiFieldProps {
  label: string
  value: string
  serverId?: string
  error?: string
  onChange: (emoji: string) => void
}

/** Um emoji só (o da reação): o botão mostra o escolhido e abre o seletor. */
export function EmojiField({ label, value, serverId, error, onChange }: EmojiFieldProps) {
  const [open, setOpen] = useState(false)
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value ? emojiWord(value) : 'nenhum'}. Trocar`} onPress={() => setOpen(true)} style={({ pressed }) => [styles.box, pressed && styles.pressed]}>
        {value ? <ReactionEmoji emoji={value} /> : <Ionicons name="happy-outline" size={20} color={colors.interactiveNormal} />}
        <Text style={styles.change}>Trocar</Text>
      </Pressable>
      <FieldNotes error={error} />
      {open ? <EmojiPickerSheet title="Escolher emoji" serverId={serverId} allowExternal onSelect={onChange} onClose={() => setOpen(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs, alignItems: 'flex-start' },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  box: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  pressed: { opacity: 0.75 },
  change: { color: colors.textMuted, fontSize: fontSize.sm }
})
