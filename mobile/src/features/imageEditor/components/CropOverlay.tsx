import { StyleSheet, View, type AccessibilityActionEvent, type DimensionValue } from 'react-native'
import { MIN_TOUCH } from '../../../shared/theme/tokens'
import { useDrag } from '../hooks/useDrag'
import type { EditHistory } from '../hooks/useEditHistory'
import { moveBox, resizeBox, type Handle, type Point, type Size } from '../lib/cropBox'
import { orientedSize } from '../lib/editState'

interface Grip extends Handle {
  label: string
}

const CORNERS: Grip[] = [
  { hx: -1, hy: -1, label: 'Canto de cima à esquerda' },
  { hx: 1, hy: -1, label: 'Canto de cima à direita' },
  { hx: -1, hy: 1, label: 'Canto de baixo à esquerda' },
  { hx: 1, hy: 1, label: 'Canto de baixo à direita' }
]
const EDGES: Grip[] = [
  { hx: 0, hy: -1, label: 'Lado de cima' },
  { hx: 0, hy: 1, label: 'Lado de baixo' },
  { hx: -1, hy: 0, label: 'Lado esquerdo' },
  { hx: 1, hy: 0, label: 'Lado direito' }
]

/** Passo do leitor de tela: 5% da foto. */
const STEP = 0.05
const MOVES: Record<string, Point & { label: string }> = {
  left: { x: -STEP, y: 0, label: 'Mover para a esquerda' },
  right: { x: STEP, y: 0, label: 'Mover para a direita' },
  up: { x: 0, y: -STEP, label: 'Mover para cima' },
  down: { x: 0, y: STEP, label: 'Mover para baixo' }
}
const MOVE_ACTIONS = Object.entries(MOVES).map(([name, { label }]) => ({ name, label }))

const pct = (v: number): DimensionValue => `${v * 100}%`
/** Onde a alça fica na caixa: começo, meio ou fim do lado. */
const along = (side: -1 | 0 | 1): DimensionValue => pct((side + 1) / 2)

interface PartProps {
  stage: Size
  history: EditHistory
  natural: Size
}

function CropGrip({ grip, stage, natural, history: { now, preview, settle, apply } }: PartProps & { grip: Grip }) {
  const resized = (delta: Point) => ({ ...now, crop: resizeBox(now.crop, grip, delta, now.ratio, orientedSize(natural, now.turns)) })
  const drag = useDrag(stage, (delta) => preview(resized(delta)), settle)
  const onAction = ({ nativeEvent }: AccessibilityActionEvent): void => {
    const step = nativeEvent.actionName === 'increment' ? STEP : -STEP
    apply(resized({ x: grip.hx * step, y: grip.hy * step }))
  }
  const corner = grip.hx !== 0 && grip.hy !== 0
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`${grip.label} do recorte`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAction}
      style={[styles.grip, { left: along(grip.hx), top: along(grip.hy) }]}
      {...drag}
    >
      <View pointerEvents="none" style={[styles.mark, corner ? styles.corner : grip.hx === 0 ? styles.flat : styles.tall]} />
    </View>
  )
}

/** A caixa do recorte por cima da foto inteira: arrastar move, as alças ajustam. */
export function CropOverlay(props: PartProps) {
  const { stage, history } = props
  const { now, shown, preview, settle, apply } = history
  const { crop, ratio } = shown
  const moved = (delta: Point) => ({ ...now, crop: moveBox(now.crop, delta.x, delta.y) })
  const drag = useDrag(stage, (delta) => preview(moved(delta)), settle)
  const place = { left: pct(crop.x), top: pct(crop.y), width: pct(crop.w), height: pct(crop.h) }
  return (
    <View style={StyleSheet.absoluteFill}>
      <View pointerEvents="none" style={styles.shade}>
        <View style={[styles.hole, place]} />
      </View>
      <View style={[styles.box, place]} pointerEvents="box-none">
        <View
          accessible
          accessibilityLabel="Recorte"
          accessibilityActions={MOVE_ACTIONS}
          onAccessibilityAction={({ nativeEvent }) => {
            const move = MOVES[nativeEvent.actionName]
            if (move) apply(moved(move))
          }}
          style={styles.frame}
          {...drag}
        />
        {(ratio === null ? [...EDGES, ...CORNERS] : CORNERS).map((grip) => (
          <CropGrip key={grip.label} grip={grip} {...props} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  shade: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  hole: { position: 'absolute', boxShadow: '0 0 0 4000px rgba(0, 0, 0, 0.6)' },
  box: { position: 'absolute' },
  frame: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: '#ffffff' },
  grip: { position: 'absolute', width: MIN_TOUCH, height: MIN_TOUCH, marginLeft: -MIN_TOUCH / 2, marginTop: -MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  mark: { backgroundColor: '#ffffff', borderRadius: 999, boxShadow: '0 0 4px rgba(0, 0, 0, 0.6)' },
  corner: { width: 18, height: 18 },
  flat: { width: 26, height: 6 },
  tall: { width: 6, height: 26 }
})
