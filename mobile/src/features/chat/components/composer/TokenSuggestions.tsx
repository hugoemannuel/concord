import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { CustomEmojiImage } from '../../../emojis/components/CustomEmojiCell'
import type { TokenSuggestion } from '../../lib/tokenSuggestions'
import { SuggestionBox, SuggestionRow } from './SuggestionBox'

function Leading({ item }: { item: TokenSuggestion }) {
  if (item.kind === 'channel') return <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.textMuted} />
  return item.customId ? <CustomEmojiImage id={item.customId} /> : <Text style={styles.emoji}>{item.value}</Text>
}

/** Lista do "#canal" e do ":emoji" em cima do campo: tocar escreve no lugar do que foi digitado. */
export function TokenSuggestions({ items, onPick }: { items: TokenSuggestion[]; onPick: (item: TokenSuggestion) => void }) {
  if (items.length === 0) return null
  return (
    <SuggestionBox label={items[0].kind === 'channel' ? 'Sugestões de canal' : 'Sugestões de emoji'}>
      {items.map((item) => (
        <SuggestionRow key={item.key} label={item.label} onPress={() => onPick(item)}>
          <View style={styles.leading}>
            <Leading item={item} />
          </View>
          <Text style={styles.label} numberOfLines={1}>
            {item.label}
          </Text>
        </SuggestionRow>
      ))}
    </SuggestionBox>
  )
}

const styles = StyleSheet.create({
  leading: { width: 32, alignItems: 'center' },
  emoji: { color: colors.textNormal, fontSize: 22 },
  label: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' }
})
