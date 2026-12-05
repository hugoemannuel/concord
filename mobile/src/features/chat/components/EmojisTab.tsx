import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { filterEmoteCategories } from '../lib/emotes'
import { CustomEmojiSections } from '../../emojis/components/CustomEmojiSections'
import type { PickerEmoji } from '../../emojis/lib/customEmojiSections'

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

/** Aba "Emojis" do seletor: os dos meus servidores e as categorias do desktop, 6 por linha. */
export function EmojisTab({ search, onSelect, onSelectCustom, serverId, allowExternal }: EmojisTabProps) {
  return (
    <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
      {onSelectCustom ? <CustomEmojiSections serverId={serverId} allowExternal={allowExternal} search={search} onSelect={onSelectCustom} /> : null}
      {filterEmoteCategories(search).map((category) => (
        <View key={category.id}>
          <Text style={styles.category}>{category.name.toUpperCase()}</Text>
          <View style={styles.grid}>
            {category.items.map((item) => (
              <Pressable key={item.emoji} accessibilityRole="button" accessibilityLabel={item.label} onPress={() => onSelect(item.emoji)} style={styles.cell}>
                <Text style={styles.emoji}>{item.emoji}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  category: { color: colors.textSecondary, fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '16.66%', height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  emoji: { fontSize: 24 }
})
