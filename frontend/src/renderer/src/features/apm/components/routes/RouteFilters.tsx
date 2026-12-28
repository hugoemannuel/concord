import type { EndpointRow } from '../../api/apmTypes'
import type { ApmUrl } from '../../lib/apmUrl'
import { shownLabel } from '../../lib/apmFormat'
import { hasRouteFilter, methodsIn, ROUTE_CHIPS } from '../../lib/routeFilters'
import Button from '../../../../shared/ui/Button'
import { FilterChips } from '../shared/FilterChips'
import { UrlSearch } from '../shared/UrlSearch'

/** Busca e filtros da tabela de rotas; tudo vai para a URL. */
export function RouteFilters({
  rows,
  shown,
  url,
  onChange
}: {
  rows: EndpointRow[]
  shown: number
  url: ApmUrl
  onChange: (patch: Partial<ApmUrl>) => void
}): React.JSX.Element {
  const chips = ROUTE_CHIPS.map((c) => ({
    id: c.id,
    label: c.label,
    count: rows.filter(c.test).length
  }))
  const methods = methodsIn(rows).map((m) => ({ id: m, label: m }))
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <UrlSearch
        value={url.search}
        onChange={(search) => onChange({ search })}
        placeholder="Buscar rota"
      />
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        <FilterChips
          label="Mostrar só"
          options={chips}
          value={url.only}
          onChange={(only) => onChange({ only })}
        />
        {methods.length > 1 && (
          <FilterChips
            label="Método"
            options={methods}
            value={url.method}
            onChange={(method) => onChange({ method })}
          />
        )}
      </div>
      <div className="flex min-h-8 flex-wrap items-center gap-3 text-ds-sm text-muted">
        <span role="status">{shownLabel(shown, rows.length, 'rota', 'rotas')}</span>
        {hasRouteFilter(url) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange({ search: '', only: '', method: '' })}
          >
            Limpar filtros
          </Button>
        )}
      </div>
    </div>
  )
}
