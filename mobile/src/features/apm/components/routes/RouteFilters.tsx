import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { TextLink } from '../../../../shared/ui/TextLink'
import { ChipsField, SearchField } from '../../../team/components/kit/Fields'
import type { EndpointRow } from '../../api/apmTypes'
import { shownLabel } from '../../lib/apmFormat'
import { DEFAULT_ROUTE_SORT, hasRouteFilter, methodsIn, NO_ROUTE_FILTER, ROUTE_CHIPS, ROUTE_SORT_KEYS, type RouteFilter, type RouteSortKey } from '../../lib/routeFilters'
import { parseSort } from '../../lib/tableSort'
import { SortPicker, type SortColumn } from '../shared/SortPicker'
import { TermsHelp, type TermLabel } from '../shared/TermsHelp'

const COLUMNS: readonly SortColumn<RouteSortKey>[] = [
  { value: 'rota', label: 'Rota', text: true },
  { value: 'agonia', label: 'Agonia' },
  { value: 'pedidos', label: 'Pedidos' },
  { value: 'p50', label: 'Metade em até' },
  { value: 'p95', label: '95% em até' },
  { value: 'falhas', label: 'Com falha' },
  { value: 'tempo', label: 'Tempo total' }
]

const TERMS: readonly TermLabel[] = [
  { label: 'Agonia', term: 'agonia' },
  { label: 'Pedidos', term: 'pedidos' },
  { label: 'Metade em até', term: 'p50' },
  { label: '95% em até', term: 'p95' },
  { label: 'Com falha', term: 'falhas' },
  { label: 'Tempo total', term: 'tempoTotal' },
  { label: 'N+1', term: 'repetida' }
]

interface RouteFiltersProps {
  rows: EndpointRow[]
  shown: number
  filter: RouteFilter
  onChange: (patch: Partial<RouteFilter>) => void
}

/** Busca, filtros e ordem da lista de rotas. Tocar no filtro ligado desliga. */
export function RouteFilters({ rows, shown, filter, onChange }: RouteFiltersProps) {
  const chips = ROUTE_CHIPS.map((c) => ({ value: c.id, label: `${c.label} (${rows.filter(c.test).length})` }))
  const methods = methodsIn(rows).map((m) => ({ value: m, label: m }))
  return (
    <>
      <SearchField value={filter.search} onChange={(search) => onChange({ search })} placeholder="Buscar rota" />
      <ChipsField multiple legend="Mostrar só" options={chips} selected={[filter.only]} onToggle={(id) => onChange({ only: id === filter.only ? '' : id })} />
      {methods.length > 1 ? <ChipsField multiple legend="Método" options={methods} selected={[filter.method]} onToggle={(m) => onChange({ method: m === filter.method ? '' : m })} /> : null}
      <SortPicker columns={COLUMNS} sort={parseSort(filter.sort, ROUTE_SORT_KEYS, DEFAULT_ROUTE_SORT)} onSort={(sort) => onChange({ sort })} />
      <Text accessibilityLiveRegion="polite" style={styles.shown}>
        {shownLabel(shown, rows.length, 'rota', 'rotas')}
      </Text>
      {hasRouteFilter(filter) ? <TextLink title="Limpar filtros" onPress={() => onChange({ ...NO_ROUTE_FILTER, sort: filter.sort })} /> : null}
      <TermsHelp terms={TERMS} />
    </>
  )
}

const styles = StyleSheet.create({ shown: { color: colors.textMuted, fontSize: fontSize.sm } })
