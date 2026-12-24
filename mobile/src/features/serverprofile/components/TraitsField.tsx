import { useState } from 'react'
import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { EmojiPickerSheet } from '../../chat/components/EmojiPickerSheet'
import type { ServerTrait } from '../api/serverProfile'
import { MAX_TRAIT_TEXT } from '../lib/profileDraft'

/** Até 5 traços: emoji (só os comuns: o cartão aparece também para quem está fora) e texto curto. */
export function TraitsField({ traits, onChange }: { traits: ServerTrait[]; onChange: (traits: ServerTrait[]) => void }) {
  const [picking, setPicking] = useState<number | null>(null)
  const update = (index: number, patch: Partial<ServerTrait>): void => onChange(traits.map((t, i) => (i === index ? { ...t, ...patch } : t)))
  return (
    <View style={styles.list}>
      {traits.map((trait, i) => (
        <View key={i} style={styles.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Escolher o emoji do traço ${i + 1}`} onPress={() => setPicking(i)} style={styles.emoji}>
            {trait.emoji ? <Text style={styles.emojiText}>{trait.emoji}</Text> : <Ionicons name="happy-outline" size={22} color={colors.interactiveNormal} />}
          </Pressable>
          <TextInput accessibilityLabel={`Texto do traço ${i + 1}`} value={trait.text} maxLength={MAX_TRAIT_TEXT} placeholder="Ex.: jogos à noite" placeholderTextColor={colors.textFaint} onChangeText={(text) => update(i, { text })} style={styles.input} />
        </View>
      ))}
      {picking !== null ? <EmojiPickerSheet title="Escolher emoji" customs={false} onSelect={(emoji) => update(picking, { emoji })} onClose={() => setPicking(null)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  emoji: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  emojiText: { fontSize: 20 },
  input: { flex: 1, minHeight: MIN_TOUCH, color: colors.textNormal, fontSize: fontSize.md }
})
