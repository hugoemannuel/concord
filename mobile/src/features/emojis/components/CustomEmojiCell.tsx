import { Image, Pressable, StyleSheet, View } from 'react-native'
import { MIN_TOUCH, radius } from '../../../shared/theme/tokens'
import { useEmojiImage } from '../../chat/components/MessageText'
import type { PickerEmoji } from '../lib/customEmojiSections'

/** Um emoji de servidor no seletor (6 por linha). A imagem só baixa com a célula montada. */
export function CustomEmojiCell({ emoji, onSelect }: { emoji: PickerEmoji; onSelect: (emoji: PickerEmoji) => void }) {
  const src = useEmojiImage(emoji.id, true)
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`:${emoji.name}:`} onPress={() => onSelect(emoji)} style={styles.cell}>
      {src ? <Image source={{ uri: src }} style={styles.image} resizeMode="contain" /> : <View style={styles.loading} />}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  cell: { width: '16.66%', height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  image: { width: 28, height: 28 },
  loading: { width: 24, height: 24, borderRadius: radius.sm, backgroundColor: 'rgba(255,255,255,0.1)' }
})
