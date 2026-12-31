import { useEffect, useRef } from 'react'
import { usePointerDrag } from '../hooks/usePointerDrag'
import { moveBox, resizeBox, type Box, type Handle, type Point, type Size } from '../lib/cropBox'
import { orientedSize, type EditState } from '../lib/editState'
import { arrowDelta } from '../lib/editorKeys'
import type { EditHistory } from '../hooks/useEditHistory'

interface Grip extends Handle {
  label: string
  /** Onde fica na caixa e o desenho da alça. */
  place: string
  mark: string
}

const CORNERS: Grip[] = [
  { hx: -1, hy: -1, label: 'Canto de cima à esquerda', place: 'left-0 top-0 cursor-nwse-resize', mark: 'size-4 rounded-full' },
  { hx: 1, hy: -1, label: 'Canto de cima à direita', place: 'left-full top-0 cursor-nesw-resize', mark: 'size-4 rounded-full' },
  { hx: -1, hy: 1, label: 'Canto de baixo à esquerda', place: 'left-0 top-full cursor-nesw-resize', mark: 'size-4 rounded-full' },
  { hx: 1, hy: 1, label: 'Canto de baixo à direita', place: 'left-full top-full cursor-nwse-resize', mark: 'size-4 rounded-full' }
]
const EDGES: Grip[] = [
  { hx: 0, hy: -1, label: 'Lado de cima', place: 'left-1/2 top-0 cursor-ns-resize', mark: 'h-1.5 w-6 rounded-full' },
  { hx: 0, hy: 1, label: 'Lado de baixo', place: 'left-1/2 top-full cursor-ns-resize', mark: 'h-1.5 w-6 rounded-full' },
  { hx: -1, hy: 0, label: 'Lado esquerdo', place: 'left-0 top-1/2 cursor-ew-resize', mark: 'h-6 w-1.5 rounded-full' },
  { hx: 1, hy: 0, label: 'Lado direito', place: 'left-full top-1/2 cursor-ew-resize', mark: 'h-6 w-1.5 rounded-full' }
]

const pct = (v: number): string => `${v * 100}%`

interface PartProps {
  stage: Size
  history: EditHistory
}

/** Liga o arrasto e as setas a uma mudança do recorte. */
function useCropPart(
  { stage, history }: PartProps,
  tag: string,
  change: (box: Box, delta: Point) => Box
): ReturnType<typeof usePointerDrag> & { onKeyDown: (e: React.KeyboardEvent) => void } {
  const { now, preview, settle, apply } = history
  const moved = (delta: Point): EditState => ({ ...now, crop: change(now.crop, delta) })
  const drag = usePointerDrag(stage, (delta) => preview(moved(delta)), settle)
  const onKeyDown = (e: React.KeyboardEvent): void => {
    const delta = arrowDelta(e)
    if (!delta) return
    e.preventDefault()
    e.stopPropagation()
    apply(moved(delta), tag)
  }
  return { ...drag, onKeyDown }
}

function CropGrip({ grip, natural, ...part }: PartProps & { grip: Grip; natural: Size }): React.JSX.Element {
  const { ratio, turns } = part.history.now
  const image = orientedSize(natural, turns)
  const handlers = useCropPart(part, `alca:${grip.label}`, (box, delta) => resizeBox(box, grip, delta, ratio, image))
  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={`${grip.label}: use as setas para ajustar o recorte`}
      className={`focus-ring absolute flex size-11 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full ${grip.place}`}
      {...handlers}
    >
      <span className={`bg-white shadow-md ring-1 ring-black/40 ${grip.mark}`} />
    </div>
  )
}

/** A caixa do recorte por cima da foto inteira: arrastar move, as alças ajustam, as setas fazem os dois. */
function CropOverlay({ natural, ...part }: PartProps & { natural: Size }): React.JSX.Element {
  const { crop, ratio } = part.history.shown
  const frame = useRef<HTMLDivElement>(null)
  // O teclado começa na caixa: as setas já movem e o Enter confirma.
  useEffect(() => frame.current?.focus({ preventScroll: true }), [])
  const handlers = useCropPart(part, 'mover', (box, { x, y }) => moveBox(box, x, y))
  const place = { left: pct(crop.x), top: pct(crop.y), width: pct(crop.w), height: pct(crop.h) }
  const grips = ratio === null ? [...EDGES, ...CORNERS] : CORNERS
  return (
    <div className="absolute inset-0">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute shadow-[0_0_0_9999px_rgba(0,0,0,0.6)]" style={place} />
      </div>
      <div className="absolute" style={place}>
        <div
          ref={frame}
          role="group"
          tabIndex={0}
          aria-label="Recorte: use as setas para mover e Enter para confirmar"
          className="focus-ring absolute inset-0 cursor-move touch-none border-2 border-white"
          {...handlers}
        >
          <span aria-hidden className="absolute inset-y-0 left-1/3 w-1/3 border-x border-white/40" />
          <span aria-hidden className="absolute inset-x-0 top-1/3 h-1/3 border-y border-white/40" />
        </div>
        {grips.map((grip) => (
          <CropGrip key={grip.label} grip={grip} natural={natural} {...part} />
        ))}
      </div>
    </div>
  )
}

export default CropOverlay
