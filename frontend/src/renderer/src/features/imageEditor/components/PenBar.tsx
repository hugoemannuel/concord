import { PEN_COLORS, PEN_WIDTHS, type Pen } from '../lib/strokes'
import Choice from './Choice'

export function ColorChoices({ color, onColor }: { color: string; onColor: (color: string) => void }): React.JSX.Element {
  return (
    <div role="group" aria-label="Cor" className="flex shrink-0 gap-0.5">
      {PEN_COLORS.map(({ value, label }) => (
        <Choice key={value} label={label} selected={color === value} onSelect={() => onColor(value)}>
          <span className="size-6 rounded-full ring-1 ring-white/60" style={{ backgroundColor: value }} />
        </Choice>
      ))}
    </div>
  )
}

/** Cor e espessura do traço. */
function PenBar({ pen, onPen }: { pen: Pen; onPen: (pen: Pen) => void }): React.JSX.Element {
  return (
    <>
      <ColorChoices color={pen.color} onColor={(color) => onPen({ ...pen, color })} />
      <div role="group" aria-label="Espessura" className="flex shrink-0 gap-0.5">
        {PEN_WIDTHS.map(({ value, label, dot }) => (
          <Choice key={value} label={label} selected={pen.width === value} onSelect={() => onPen({ ...pen, width: value })}>
            <span className="rounded-full bg-current" style={{ width: dot, height: dot }} />
          </Choice>
        ))}
      </div>
    </>
  )
}

export default PenBar
