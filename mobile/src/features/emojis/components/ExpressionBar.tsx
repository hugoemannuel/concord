import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { UploadFile } from '../../../shared/api/upload'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { UploadExpressionSheet } from '../../expressions/components/UploadExpressionSheet'

interface ExpressionBarProps {
  kind: 'emoji' | 'sticker'
  /** "3 / 250 emojis". */
  count: string
  canAdd: boolean
  upload: (name: string, file: UploadFile) => Promise<void>
}

const ADD_LABEL = { emoji: 'Novo emoji', sticker: 'Nova figurinha' }

/** Quantos o servidor do canal já tem e o botão de criar mais um. */
export function ExpressionBar({ kind, count, canAdd, upload }: ExpressionBarProps) {
  const [adding, setAdding] = useState(false)
  return (
    <View style={styles.bar}>
      <Text style={styles.count}>{count}</Text>
      {canAdd ? (
        <Pressable accessibilityRole="button" accessibilityLabel={ADD_LABEL[kind]} onPress={() => setAdding(true)} style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
          <Ionicons name="add" size={18} color={colors.textBrand} />
          <Text style={styles.addText}>{ADD_LABEL[kind]}</Text>
        </Pressable>
      ) : null}
      {adding ? <UploadExpressionSheet kind={kind} upload={upload} onClose={() => setAdding(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.xs },
  add: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm },
  pressed: { opacity: 0.6 },
  addText: { color: colors.textBrand, fontSize: fontSize.sm, fontWeight: '600' }
})
