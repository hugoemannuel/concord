import { useId } from 'react'
import { clock, MAX_CLIP_MS, MIN_CLIP_MS, type ClipRange } from '../lib/noteMusic'

function Slider({
  label,
  shown,
  value,
  min,
  max,
  step,
  disabled,
  onChange
}: {
  label: string
  /** O valor como a pessoa lê ("1:05", "30 s"). */
  shown: string
  value: number
  min: number
  max: number
  step: number
  disabled: boolean
  onChange: (value: number) => void
}): React.JSX.Element {
  const id = useId()
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-baseline justify-between gap-2 text-ds-xs">
        <label htmlFor={id} className="font-medium text-secondary">
          {label}
        </label>
        <span className="tabular-nums text-muted">{shown}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled || max <= min}
        aria-valuetext={shown}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-10 w-full cursor-pointer accent-brand disabled:cursor-not-allowed disabled:opacity-50 sm:h-6"
      />
    </div>
  )
}

/** Onde o trecho começa e quanto ele dura. */
export default function ClipSliders({
  songMs,
  range,
  disabled,
  onMove
}: {
  songMs: number
  range: ClipRange
  disabled: boolean
  onMove: (change: Partial<ClipRange>) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <Slider
        label="Começo do trecho"
        shown={`${clock(range.startMs)} de ${clock(songMs)}`}
        value={range.startMs}
        min={0}
        max={songMs - range.lengthMs}
        step={500}
        disabled={disabled}
        onChange={(startMs) => onMove({ startMs })}
      />
      <Slider
        label="Duração do trecho"
        shown={`${Math.round(range.lengthMs / 1000)} s`}
        value={range.lengthMs}
        min={MIN_CLIP_MS}
        max={Math.min(MAX_CLIP_MS, songMs)}
        step={1000}
        disabled={disabled}
        onChange={(lengthMs) => onMove({ lengthMs })}
      />
    </div>
  )
}
