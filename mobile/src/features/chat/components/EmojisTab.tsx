import { useCallback } from 'react'
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { CustomEmojiCell } from '../../emojis/components/CustomEmojiCell'
import { useEmojiPickerRows } from '../../emojis/hooks/useEmojiPickerRows'
import type { PickerEmoji } from '../../emojis/lib/customEmojiSections'
import type { EmojiPickerRow } from '../../emojis/lib/emojiPickerRows'

interface EmojisTabProps {
  search: string
  onSelect: (emoji: string) => void
  /** Emoji personalizado dos meus servidores; sem ele, só os emojis comuns. */
  onSelectCustom?: (emoji: PickerEmoji) => void
  /** Servidor atual: os emojis dele vêm primeiro. */
  serverId?: string | null
  /** Emojis de outros servidores liberados aqui (USE_EXTERNAL_EMOJIS). */
  allowExternal?: boolean
}

type RowProps = { row: EmojiPickerRow } & Pick<EmojisTabProps, 'onSelect' | 'onSelectCustom'>

function Row({ row, onSelect, onSelectCustom }: RowProps) {
  if (row.kind === 'notice') return <Text style={styles.notice}>{row.text}</Text>
  if (row.kind === 'header') {
    return (
      <Text accessibilityRole="header" style={styles.category}>
        {row.text.toUpperCase()}
      </Text>
    )
  }
  if (row.kind === 'custom') {
    return (
      <View style={styles.row}>
        {row.emojis.map((emoji) => (
          <CustomEmojiCell key={emoji.id} emoji={emoji} onSelect={(e) => onSelectCustom?.(e)} />
        ))}
      </View>
    )
  }
  return (
    <View style={styles.row}>
      {row.emojis.map((item) => (
        <Pressable key={item.emoji} accessibilityRole="button" accessibilityLabel={item.label} onPress={() => onSelect(item.emoji)} style={styles.cell}>
          <Text style={styles.emoji}>{item.emoji}</Text>
        </Pressable>
      ))}
    </View>
  )
}

/** Aba "Emojis" do seletor: os dos meus servidores e as categorias do desktop, 6 por linha. */
export function EmojisTab({ search, onSelect, onSelectCustom, serverId, allowExternal }: EmojisTabProps) {
  const rows = useEmojiPickerRows({ search, serverId, allowExternal, customs: Boolean(onSelectCustom) })
  const renderItem = useCallback(({ item }: { item: EmojiPickerRow }) => <Row row={item} onSelect={onSelect} onSelectCustom={onSelectCustom} />, [onSelect, onSelectCustom])
  return <FlatList data={rows} keyExtractor={(row) => row.key} renderItem={renderItem} initialNumToRender={12} windowSize={5} keyboardShouldPersistTaps="handled" />
}

const styles = StyleSheet.create({
  notice: { color: colors.textMuted, fontSize: 12, marginBottom: spacing.sm },
  category: { color: colors.textSecondary, fontSize: 10, fontWeight: '700', letterSpacing: 1, marginTop: spacing.sm, marginBottom: spacing.xs },
  row: { flexDirection: 'row' },
  cell: { width: '16.66%', height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  emoji: { fontSize: 24 }
})
