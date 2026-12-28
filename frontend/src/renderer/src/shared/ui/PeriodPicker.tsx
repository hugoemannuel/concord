/** Seletor de período, em dias (1 = 24 h). */
export function PeriodPicker({
  periods,
  days,
  onChange
}: {
  periods: readonly number[]
  days: number
  onChange: (days: number) => void
}): React.JSX.Element {
  return (
    <div role="group" aria-label="Período" className="flex flex-wrap gap-1">
      {periods.map((d) => (
        <button
          key={d}
          type="button"
          aria-pressed={d === days}
          onClick={() => onChange(d)}
          className={`focus-ring min-h-10 cursor-pointer whitespace-nowrap rounded-md px-3 text-ds-sm font-medium transition-colors ${
            d === days ? 'bg-brand text-white' : 'bg-fg/10 text-normal hover:bg-fg/15'
          }`}
        >
          {d === 1 ? '24 h' : `${d} dias`}
        </button>
      ))}
    </div>
  )
}
