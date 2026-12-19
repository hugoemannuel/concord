import IconButton from '../../../shared/ui/IconButton'
import { MinusIcon, PlusIcon } from '../../../shared/ui/icons'

/** − número +, com os botões travando nos limites. */
function Stepper({
  label,
  value,
  min,
  max,
  onChange
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (n: number) => void
}): React.JSX.Element {
  return (
    <div role="group" aria-label={label} className="flex items-center rounded-md bg-fg/10">
      <IconButton icon={MinusIcon} label={`Diminuir ${label.toLowerCase()}`} size="lg" disabled={value <= min} onClick={() => onChange(value - 1)} />
      <output aria-live="polite" className="min-w-8 text-center text-ds-md font-bold text-strong">
        {value}
      </output>
      <IconButton icon={PlusIcon} label={`Aumentar ${label.toLowerCase()}`} size="lg" disabled={value >= max} onClick={() => onChange(value + 1)} />
    </div>
  )
}

export default Stepper
