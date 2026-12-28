import { Link } from 'react-router-dom'
import { ChevronRightIcon } from '../../../../shared/ui/icons'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { API_ONLY_TOOLS, TEAM_SHORTCUTS } from '../../lib/teamTools'

/** Atalhos para as telas do time e o que ainda só existe pela API. */
export function TeamTools(): React.JSX.Element {
  return (
    <section aria-labelledby="admin-ferramentas" className="flex flex-col gap-3">
      <SectionHeader as="h2" id="admin-ferramentas">
        Ferramentas do time
      </SectionHeader>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {TEAM_SHORTCUTS.map((s) => (
          <li key={s.to}>
            <Link
              to={s.to}
              className="focus-ring flex min-h-14 items-center gap-3 rounded-lg bg-surface p-3 transition-colors hover:bg-fg/5"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-ds-sm font-semibold text-strong">{s.label}</span>
                <span className="text-ds-xs text-muted">{s.description}</span>
              </span>
              <ChevronRightIcon size={16} className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      {API_ONLY_TOOLS.length > 0 && (
        <>
          <h3 className="text-ds-sm font-semibold text-strong">Só pela API, ainda sem tela</h3>
          <ul className="flex flex-col gap-2">
            {API_ONLY_TOOLS.map((t) => (
              <li key={t.label} className="flex flex-col gap-1 rounded-lg bg-surface p-3">
                <span className="text-ds-sm text-normal">{t.label}</span>
                {t.routes.map((r) => (
                  <code key={r} className="break-all text-ds-xs text-muted">
                    {r}
                  </code>
                ))}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
