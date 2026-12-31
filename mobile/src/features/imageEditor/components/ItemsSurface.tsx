import { useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { MIN_TOUCH } from '../../../shared/theme/tokens'
import type { EditHistory } from '../hooks/useEditHistory'
import { useItemGesture } from '../hooks/useItemGesture'
import type { Items } from '../hooks/useItems'
import type { Point } from '../lib/cropBox'
import { itemSize } from '../lib/itemSkia'
import { isPlaced, type PlacedLayer } from '../lib/layers'
import { itemAt, itemOnStage } from '../lib/placing'
import type { Viewport } from '../lib/viewport'

const nameOf = (item: PlacedLayer): string => `Texto: ${item.text}`

interface ItemsSurfaceProps {
  viewport: Viewport
  history: EditHistory
  items: Items
  /** Tocar de novo na peça escolhida. */
  onOpen: (item: PlacedLayer) => void
}

/** Textos e figurinhas por cima da foto: um dedo arrasta, dois aumentam e giram. */
export function ItemsSurface({ viewport, history: { now, shown, settle }, items, onOpen }: ItemsSurfaceProps) {
  const wasSelected = useRef(false)
  const placed = shown.layers.filter(isPlaced).map((item) => ({ item, place: itemOnStage(item, itemSize(item, viewport.image), viewport) }))

  const grab = (at: Point): PlacedLayer | null => {
    const item = itemAt(placed, at, MIN_TOUCH)
    wasSelected.current = item !== null && item.id === items.selected?.id
    items.select(item?.id ?? null)
    return item
  }
  const gesture = useItemGesture({ viewport, bounds: now.crop, grab, onDrag: items.preview, onDrop: settle, onTap: (item) => wasSelected.current && onOpen(item) })

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* As molduras não recebem toque (quem acha a peça é a conta), mas o leitor de tela as escolhe. */}
      {placed.map(({ item, place }) => (
        <View
          key={item.id}
          accessible
          accessibilityRole="button"
          accessibilityLabel={nameOf(item)}
          accessibilityState={{ selected: item.id === items.selected?.id }}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={() => items.select(item.id)}
          style={[
            styles.box,
            item.id === items.selected?.id && styles.selected,
            { width: place.width, height: place.height, left: place.x - place.width / 2, top: place.y - place.height / 2, transform: [{ rotate: `${item.angle}rad` }] }
          ]}
        />
      ))}
      <View testID="area-das-pecas" importantForAccessibility="no" style={StyleSheet.absoluteFill} {...gesture} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { position: 'absolute', borderRadius: 4 },
  selected: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#ffffff' }
})
