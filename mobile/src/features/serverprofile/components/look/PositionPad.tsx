import { Ionicons } from '@expo/vector-icons'
import { useRef, type ComponentRef } from 'react'
import { Image, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native'
import { mediaSrc } from '../../../../shared/lib/mediaUrl'
import { colors, MIN_TOUCH, radius } from '../../../../shared/theme/tokens'
import { IMAGE_POSITIONS } from '../../../appearance/lib/imagePosition'
import { positionAt } from '../../lib/positionAt'

/**
 * Onde a imagem se apoia: tocar numa parte dela ou arrastar o dedo até lá. Cada parte é um botão, para o leitor de
 * tela e o teclado; o arrastar é da área inteira.
 */
export function PositionPad({ image, value, onPick }: { image: string; value: string; onPick: (id: string) => void }) {
  const pad = useRef<ComponentRef<typeof View>>(null)
  const box = useRef({ x: 0, y: 0, width: 0, height: 0 })
  const drag = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent): void => {
    const { x, y, width, height } = box.current
    if (width === 0) return
    const id = positionAt((pageX - x) / width, (pageY - y) / height)
    if (id !== value) onPick(id)
  }
  return (
    <View
      ref={pad}
      testID="position-pad"
      accessibilityRole="radiogroup"
      accessibilityLabel="Posição da imagem"
      onTouchStart={() => pad.current?.measureInWindow((x, y, width, height) => (box.current = { x, y, width, height }))}
      onMoveShouldSetResponderCapture={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={() => true}
      onResponderMove={drag}
      style={styles.pad}
    >
      <Image source={{ uri: mediaSrc(image) ?? undefined }} resizeMode="cover" accessible={false} style={StyleSheet.absoluteFill} />
      {IMAGE_POSITIONS.map((p) => {
        const selected = p.id === value
        return (
          <Pressable key={p.id} accessibilityRole="radio" accessibilityLabel={p.label} accessibilityState={{ checked: selected }} onPress={() => onPick(p.id)} style={styles.cell}>
            <View style={[styles.mark, selected && styles.on]}>
              <Ionicons name={p.arrow === undefined ? 'locate-outline' : 'arrow-up'} size={18} color={colors.white} style={{ transform: [{ rotate: `${p.arrow ?? 0}deg` }] }} />
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  pad: { width: '100%', maxWidth: 320, aspectRatio: 16 / 9, flexDirection: 'row', flexWrap: 'wrap', borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput },
  cell: { width: '33.33%', height: '33.33%', minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  // Por cima de qualquer imagem: o círculo escuro garante a seta branca visível.
  mark: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  on: { backgroundColor: colors.brand, borderWidth: 2, borderColor: colors.white }
})
