import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { SearchField } from '../../../team/components/kit/Fields'
import { ListPane } from '../../../team/components/kit/ListPane'
import { Notice } from '../../../team/components/kit/LoadPane'
import { fetchQueries, type QueriesOverview } from '../../api/apm'
import { useApmData } from '../../hooks/useApmData'
import { formatDuration, shownLabel } from '../../lib/apmFormat'
import { windowQuery } from '../../lib/apmUrl'
import { visibleQueries } from '../../lib/queryTable'
import type { ApmViewProps } from '../../lib/viewProps'
import { DataBlock, EmptyPeriod, RefreshFailed } from '../shared/DataBlock'
import { TermsHelp, type TermLabel } from '../shared/TermsHelp'
import { QueryCard, QuerySort, SERVER_SHARE } from './QueryCards'

const TERMS: readonly TermLabel[] = [
  { label: SERVER_SHARE, term: 'consultaTempo' },
  { label: 'N+1', term: 'repetida' }
]

/** Quantas aparecem e quanto o servidor esperou por elas. */
function Shown({ data, shown }: { data: QueriesOverview; shown: number }) {
  return (
    <Text accessibilityLiveRegion="polite" style={styles.shown}>
      {shownLabel(shown, data.queries.length, 'consulta', 'consultas')}. O servidor passou {formatDuration(data.db_total_ms)} esperando o banco neste período.
    </Text>
  )
}

/** "Qual consulta ao banco pesa mais?" */
export function QueriesView({ range, version, onRetry, top }: ApmViewProps) {
  const list = useApmData(fetchQueries, windowQuery(range), version)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('')
  const all = list.data?.queries ?? []
  const rows = visibleQueries(all, search, sort)
  return (
    <ListPane
      items={rows}
      keyOf={(q) => q.id}
      renderItem={(q) => <QueryCard row={q} range={range} />}
      header={
        <>
          {top}
          <RefreshFailed state={list} what="as consultas" onRetry={onRetry} />
          {list.data && all.length > 0 ? (
            <>
              <SearchField value={search} onChange={setSearch} placeholder="Buscar consulta, tabela ou rota" />
              <QuerySort sort={sort} onSort={setSort} />
              <Shown data={list.data} shown={rows.length} />
              <TermsHelp terms={TERMS} />
            </>
          ) : null}
        </>
      }
      empty={
        <DataBlock state={{ ...list, failed: list.failed && list.data === null }} what="as consultas" onRetry={onRetry}>
          {() => (all.length === 0 ? <EmptyPeriod view="consultas" /> : <Notice>Nenhuma consulta com esta busca.</Notice>)}
        </DataBlock>
      }
      busy={list.busy}
      onReload={onRetry}
    />
  )
}

const styles = StyleSheet.create({ shown: { color: colors.textMuted, fontSize: fontSize.sm } })
