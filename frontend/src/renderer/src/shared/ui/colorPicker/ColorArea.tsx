import { areaFromPoint, hsvToHex, percent, stepArea, type Hsv } from '../../lib/hsv'
import { dragHandlers } from './pointerDrag'

/** Brilho de baixo para cima e saturação da esquerda para a direita, sobre o matiz. */
const AREA_SHADES = 'linear-gradient(to top, #000, rgba(0, 0, 0, 0)), linear-gradient(to right, #fff, rgba(255, 255, 255, 0))'

/** Área de saturação e brilho: um controle 2D (setas nos dois eixos, arrastar, tocar). */
export default function ColorArea({
  hsv,
  label,
  onChange
}: {
  hsv: Hsv
  label: string
  onChange: (next: Hsv) => void
}): React.JSX.Element {
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={`${label}: saturação e brilho`}
      aria-roledescription="controle 2D"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(hsv.s * 100)}
      aria-valuetext={`Saturação ${percent(hsv.s)}, brilho ${percent(hsv.v)}`}
      onKeyDown={(e) => {
        const next = stepArea(hsv, e.key, e.shiftKey)
        if (!next) return
        e.preventDefault()
        onChange(next)
      }}
      {...dragHandlers((x, y, rect) => onChange({ ...hsv, ...areaFromPoint(x, y, rect) }))}
      className="focus-ring relative h-36 w-full cursor-crosshair touch-none select-none rounded-md border border-subtle sm:h-40"
      style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)`, backgroundImage: AREA_SHADES }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md shadow-black/50"
        style={{ left: percent(hsv.s), top: percent(1 - hsv.v), background: hsvToHex(hsv) }}
      />
    </div>
  )
}
