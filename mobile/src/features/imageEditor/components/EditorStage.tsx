import { Canvas, createPicture, Group, Picture } from '@shopify/react-native-skia'
import { useState, type ReactNode } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import type { Size } from '../lib/cropBox'
import type { EditState } from '../lib/editState'
import { dropLayer, type Layer } from '../lib/layers'
import type { Photo } from '../lib/photo'
import { photoPlacement } from '../lib/photoPlacement'
import { drawLayers } from '../lib/renderScene'
import { viewportOf, viewScale, type Viewport } from '../lib/viewport'

/** As camadas por cima da foto, com o mesmo desenho do arquivo final. */
function LayersCanvas({ layers, viewport }: { layers: Layer[]; viewport: Viewport }) {
  if (layers.length === 0) return null
  const { image, view } = viewport
  const picture = createPicture((canvas) => drawLayers(canvas, layers, image), image)
  return (
    <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Group transform={[{ scale: viewScale(viewport) }, { translateX: -view.x }, { translateY: -view.y }]}>
        <Picture picture={picture} />
      </Group>
    </Canvas>
  )
}

interface EditorStageProps {
  photo: Photo
  state: EditState
  /** Mostra a foto inteira (recortando) em vez do pedaço que vai ser enviado. */
  whole: boolean
  /** A peça que está no campo de texto não aparece na foto enquanto isso. */
  hidden?: string
  children: (viewport: Viewport) => ReactNode
}

/** A foto no maior tamanho que cabe, com a ferramenta em uso por cima. */
export function EditorStage({ photo, state, whole, hidden, children }: EditorStageProps) {
  const [room, setRoom] = useState<Size | null>(null)
  const viewport = room && viewportOf(photo.natural, state, room, whole)
  return (
    <View testID="palco" style={styles.room}>
      <View
        style={styles.fill}
        onLayout={({ nativeEvent: { layout } }) => setRoom({ width: Math.max(1, layout.width), height: Math.max(1, layout.height) })}
      >
        {room && viewport ? (
          <View style={viewport.stage}>
            <View pointerEvents="none" style={styles.photo}>
              <Image
                accessible
                accessibilityLabel="Prévia da foto"
                source={{ uri: photo.file.uri }}
                resizeMode="stretch"
                resizeMethod="resize"
                fadeDuration={0}
                style={[styles.image, photoPlacement(photo.natural, state, viewport, room)]}
              />
              <LayersCanvas layers={hidden ? dropLayer(state.layers, hidden) : state.layers} viewport={viewport} />
            </View>
            {children(viewport)}
          </View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  // A folga das bordas deixa as alças do recorte inteiras na tela.
  room: { flex: 1, padding: spacing.xl },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  photo: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  image: { position: 'absolute' }
})
