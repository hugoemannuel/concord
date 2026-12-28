import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import ColorPicker from '../../../shared/ui/colorPicker/ColorPicker'
import IconButton from '../../../shared/ui/IconButton'
import { CheckIcon, PlusIcon, TrashIcon } from '../../../shared/ui/icons'
import { ChipGroup } from '../../settings/components/profile/controls'
import { gradientArrow } from '../../settings/components/profile/theme/effectIcons'
import {
  addStop,
  fillInk,
  GRADIENT_ANGLES,
  MAX_FILL_COLORS,
  MIN_GRADIENT_COLORS,
  removeStop,
  setStop,
  withAngle,
  type Fill
} from '../lib/bannerFill'

const DIRECTION_CHIPS = GRADIENT_ANGLES.map((d) => ({
  id: String(d.angle),
  label: d.label,
  icon: gradientArrow(d.angle),
  iconOnly: true
}))

/** As cores do degradê: tocar escolhe qual o seletor edita; mais uma e tirar a escolhida. */
function GradientStops({
  colors,
  selected,
  onSelect,
  onAdd,
  onRemove
}: {
  colors: string[]
  selected: number
  onSelect: (index: number) => void
  onAdd: () => void
  onRemove: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Cores do degradê" className="flex flex-wrap gap-2">
        {colors.map((color, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={i === selected}
            aria-label={`Cor ${i + 1} (${color})`}
            title={`Cor ${i + 1}`}
            onClick={() => onSelect(i)}
            style={{ background: color }}
            className={`focus-ring flex size-10 cursor-pointer items-center justify-center rounded-md border ${
              fillInk([color]) === 'light' ? 'text-white' : 'text-black'
            } ${i === selected ? 'border-strong ring-2 ring-brand' : 'border-subtle'}`}
          >
            {i === selected && <CheckIcon size={16} />}
          </button>
        ))}
      </div>
      {colors.length < MAX_FILL_COLORS && (
        <Button variant="ghost" size="sm" icon={PlusIcon} onClick={onAdd}>
          Mais uma cor
        </Button>
      )}
      {colors.length > MIN_GRADIENT_COLORS && (
        <IconButton icon={TrashIcon} label={`Tirar a cor ${selected + 1}`} onClick={onRemove} />
      )}
    </div>
  )
}

/** Direção: as oito setas e o ângulo livre. */
function GradientDirection({ angle, onChange }: { angle: number; onChange: (angle: number) => void }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <ChipGroup
        label="Direção do degradê"
        options={DIRECTION_CHIPS}
        value={String(angle)}
        onPick={(id) => onChange(Number(id))}
        className="grid-cols-4 sm:grid-cols-8"
      />
      <label className="flex flex-col gap-1 text-ds-sm text-normal">
        Ângulo: {angle}°
        <input
          type="range"
          min={0}
          max={359}
          value={angle}
          onChange={(e) => onChange(Number(e.target.value))}
          className="focus-ring w-full cursor-pointer"
        />
      </label>
    </div>
  )
}

/** Um preenchimento já aberto: as cores do degradê (ou a única), o seletor completo e a direção. */
export default function FillControls<T extends Fill>({
  label,
  value,
  onChange
}: {
  /** O que está sendo pintado, em minúsculas ("banner", "fundo"). */
  label: string
  value: T
  onChange: (fill: T) => void
}): React.JSX.Element {
  const [picked, setPicked] = useState(0)
  const colors = value.colors ?? []
  const gradient = colors.length >= MIN_GRADIENT_COLORS
  const selected = Math.min(picked, Math.max(colors.length - 1, 0))
  return (
    <div className="flex flex-col gap-3">
      {gradient && (
        <GradientStops
          colors={colors}
          selected={selected}
          onSelect={setPicked}
          onAdd={() => {
            onChange(addStop(value))
            setPicked(colors.length)
          }}
          onRemove={() => onChange(removeStop(value, selected))}
        />
      )}
      <div className="w-full sm:max-w-xs">
        <ColorPicker
          label={gradient ? `Cor ${selected + 1} do degradê` : `Cor do ${label}`}
          value={colors[selected]}
          onChange={(hex) => onChange(setStop(value, selected, hex))}
        />
      </div>
      {gradient && <GradientDirection angle={value.angle ?? 0} onChange={(a) => onChange(withAngle(value, a))} />}
    </div>
  )
}
