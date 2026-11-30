/**
 * Volume de 0 a `max` (150% por padrão; o de cada pessoa vai a 200%): 100% é o
 * normal; acima disso é boost (em amarelo).
 */
function VolumeSlider({
  label,
  value,
  max = 1.5,
  onChange
}: {
  label: string
  value: number
  /** Teto do volume (1 = 100%). */
  max?: number
  onChange: (volume: number) => void
}): React.JSX.Element {
  const percent = Math.round(value * 100)
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between text-ds-sm font-medium text-muted">
        {label}
        <span className={percent > 100 ? 'text-warning' : 'text-strong'}>{percent}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={Math.round(max * 100)}
        step={1}
        value={percent}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="w-full cursor-pointer accent-brand"
      />
    </label>
  )
}

export default VolumeSlider
