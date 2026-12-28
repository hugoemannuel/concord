import { Image, StyleSheet, View } from 'react-native'
import { colors, radius } from '../../../../shared/theme/tokens'
import { useCropGesture } from '../../hooks/useCropGesture'
import { imagePlacement, type CropView, type Size } from '../../lib/crop/cropMath'

interface CropViewportProps {
  uri: string
  natural: Size
  frame: Size
  /** Avatar: mostra o círculo que vai aparecer. */
  round: boolean
  view: CropView
  onView: (view: CropView) => void
}

/** O quadro do recorte: a imagem atrás e o que fica de fora do círculo escurecido. */
export function CropViewport({ uri, natural, frame, round, view, onView }: CropViewportProps) {
  const gesture = useCropGesture(natural, frame, view, onView)
  return (
    <View accessible accessibilityLabel="Área do recorte: arraste para posicionar e use dois dedos para ampliar" style={[styles.frame, frame]} {...gesture}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image source={{ uri }} resizeMode="stretch" resizeMethod="resize" fadeDuration={0} style={[styles.image, imagePlacement(natural, frame, view)]} />
        <View style={[styles.guide, round && { borderRadius: frame.width / 2, boxShadow: '0 0 0 400px rgba(0, 0, 0, 0.55)' }]} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center', overflow: 'hidden', borderRadius: radius.md, backgroundColor: colors.bgInput },
  image: { position: 'absolute' },
  guide: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: colors.white }
})
