/** Marcadores curtos de uma conta ("Bot", "Time", "Suspensa"...). */
export function Markers({ items }: { items: string[] }): React.JSX.Element | null {
  if (items.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-1">
      {items.map((m) => (
        <li
          key={m}
          className="rounded-md bg-fg/10 px-1.5 py-0.5 text-ds-xxs font-medium text-normal"
        >
          {m}
        </li>
      ))}
    </ul>
  )
}
