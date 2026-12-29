import { Image, Pressable, StyleSheet, View } from 'react-native'
import { MIN_TOUCH, radius, veil } from '../../../shared/theme/tokens'
import { useEmojiImage } from '../../chat/components/MessageText'
import type { PickerEmoji } from '../lib/customEmoji'

/** A imagem do emoji de servidor; só baixa com o componente montado. */
export function CustomEmojiImage({ id }: { id: string }) {
  const src = useEmojiImage(id, true)
  return src ? <Image source={{ uri: src }} style={styles.image} resizeMode="contain" /> : <View style={styles.loading} />
}

interface CustomEmojiCellProps {
  emoji: PickerEmoji
  onSelect: (emoji: PickerEmoji) => void
  /** Segurar mostra de onde o emoji vem. */
  onDetails?: (emoji: PickerEmoji) => void
}

/** Um emoji de servidor no seletor. */
export function CustomEmojiCell({ emoji, onSelect, onDetails }: CustomEmojiCellProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`:${emoji.name}:`}
      accessibilityHint={onDetails ? 'Segure para ver de onde vem' : undefined}
      onPress={() => onSelect(emoji)}
      onLongPress={onDetails ? () => onDetails(emoji) : undefined}
      style={styles.cell}
    >
      <CustomEmojiImage id={emoji.id} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  cell: { height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  image: { width: 28, height: 28 },
  loading: { width: 24, height: 24, borderRadius: radius.sm, backgroundColor: veil(0.1) }
})
