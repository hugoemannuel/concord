import { hueFromPoint, stepHue } from '../../lib/hsv'
import { dragHandlers } from './pointerDrag'

/** O círculo de matizes aberto numa barra (vermelho, amarelo, verde, ciano, azul, magenta). */
const HUES = 'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)'

/** Barra de matiz 0–359 (setas; Shift = 10 graus; arrastar ou tocar). */
export default function HueSlider({
  hue,
  label,
  onChange
}: {
  hue: number
  label: string
  onChange: (hue: number) => void
}): React.JSX.Element {
  const value = Math.round(hue)
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={`${label}: matiz`}
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={value}
      aria-valuetext={`${value} graus`}
      onKeyDown={(e) => {
        const next = stepHue(hue, e.key, e.shiftKey)
        if (next === null) return
        e.preventDefault()
        onChange(next)
      }}
      {...dragHandlers((x, _y, rect) => onChange(hueFromPoint(x, rect)))}
      className="focus-ring relative h-6 w-full cursor-pointer touch-none select-none rounded-full border border-subtle"
      style={{ backgroundImage: HUES }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md shadow-black/50"
        style={{ left: `${(value / 359) * 100}%`, background: `hsl(${value} 100% 50%)` }}
      />
    </div>
  )
}
