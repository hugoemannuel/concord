/**
 * As teclas de um atalho, uma `<kbd>` por parte (["Ctrl", "Shift", "M"]). Quem
 * usa monta os rótulos (shared/lib/hotkeys ou o do mouse dos atalhos do app).
 */
export default function HotkeyKeys({
  labels,
  className = ''
}: {
  labels: string[]
  className?: string
}): React.JSX.Element {
  return (
    <span className={['flex flex-wrap gap-1', className].filter(Boolean).join(' ')}>
      {labels.map((label, i) => (
        <kbd
          key={`${i}-${label}`}
          className="rounded bg-fg/10 px-1.5 py-0.5 text-ds-xs font-semibold text-strong"
        >
          {label}
        </kbd>
      ))}
    </span>
  )
}
