import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { colors, MIN_TOUCH, radius } from '../../../shared/theme/tokens'
import type { GifItem } from '../api/gifs'

interface GifFavoriteButtonProps {
  gif: GifItem
  favorite: boolean
  onToggle: (gif: GifItem) => void
  style?: StyleProp<ViewStyle>
}

/** Estrela de favoritar por cima do GIF (no seletor e no chat). O alvo tem 44 dp; o quadro visível é menor. */
export function GifFavoriteButton({ gif, favorite, onToggle, style }: GifFavoriteButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={favorite ? 'Tirar dos favoritos' : 'Favoritar GIF'}
      accessibilityState={{ selected: favorite }}
      onPress={() => onToggle(gif)}
      style={[styles.target, style]}
    >
      <View style={styles.badge}>
        <Ionicons name={favorite ? 'star' : 'star-outline'} size={16} color={favorite ? colors.yellow : colors.white} />
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  target: { position: 'absolute', right: 0, top: 0, width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 30, height: 30, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.7)' }
})
