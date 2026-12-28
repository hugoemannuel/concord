import { APM_VIEWS, type ApmView } from '../lib/apmUrl'

/** As quatro visões da aba. No celular quebram de linha, sem rolar de lado. */
export function ViewSwitch({
  view,
  onChange
}: {
  view: ApmView
  onChange: (view: ApmView) => void
}): React.JSX.Element {
  return (
    <nav aria-label="Visões do desempenho" className="flex flex-wrap gap-1">
      {APM_VIEWS.map((v) => {
        const on = v.id === view
        return (
          <button
            key={v.id}
            type="button"
            aria-current={on ? 'page' : undefined}
            onClick={() => onChange(v.id)}
            className={`focus-ring min-h-10 cursor-pointer rounded-md px-3 text-ds-sm font-medium transition-colors ${
              on ? 'bg-brand/20 text-strong' : 'text-secondary hover:bg-hover hover:text-strong'
            }`}
          >
            {v.label}
          </button>
        )
      })}
    </nav>
  )
}
