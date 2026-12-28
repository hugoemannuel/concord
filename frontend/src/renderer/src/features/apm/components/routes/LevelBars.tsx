/** Um nível em barrinhas (o número vai junto, para não depender do desenho). */
export function LevelBars({ level, max }: { level: number; max: number }): React.JSX.Element {
  const tone = level >= 3 ? 'bg-warning' : 'bg-brand'
  return (
    <span className="inline-flex items-end gap-2">
      <span className="text-strong tabular-nums">
        {level}
        <span className="sr-only"> de {max}</span>
      </span>
      <span aria-hidden="true" className="inline-flex items-end gap-0.5">
        {Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            className={`w-1 rounded-full ${i < level ? tone : 'bg-fg/15'}`}
            style={{ height: 6 + i * 3 }}
          />
        ))}
      </span>
    </span>
  )
}
