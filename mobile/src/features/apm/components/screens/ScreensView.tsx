import { router } from 'expo-router'
import { useState } from 'react'
import { Section } from '../../../team/components/kit/Blocks'
import { FactCard } from '../../../team/components/kit/FactCard'
import { ScrollPane } from '../../../team/components/kit/ScrollPane'
import { apmItemRoute } from '../../../team/lib/teamArea'
import { fetchRenderOverview, type RenderOverview, type RenderScreenRow } from '../../api/apm'
import { useApmData } from '../../hooks/useApmData'
import { formatCount, formatDuration, formatPct } from '../../lib/apmFormat'
import { phaseName, screenName } from '../../lib/apmNames'
import { windowQuery } from '../../lib/apmUrl'
import { DEFAULT_SCREEN_SORT, SCREEN_SORT_KEYS, slowShare, sortedScreens, type ScreenSortKey } from '../../lib/screenTable'
import { parseSort } from '../../lib/tableSort'
import { renderTiles } from '../../lib/tiles'
import type { ApmViewProps } from '../../lib/viewProps'
import { timeFact } from '../routes/RouteCard'
import { DataBlock, EmptyPeriod } from '../shared/DataBlock'
import { RenderCharts } from '../shared/PeriodCharts'
import { SortPicker, type SortColumn } from '../shared/SortPicker'
import { RENDER_TERMS, Summary } from '../shared/Summary'
import { VersionCards } from './VersionCards'

const COLUMNS: readonly SortColumn<ScreenSortKey>[] = [
  { value: 'tela', label: 'Tela', text: true },
  { value: 'engasgos', label: 'Engasgaram' },
  { value: 'p50', label: 'Metade em até' },
  { value: 'p95', label: '95% em até' },
  { value: 'desenhos', label: 'Desenhos' },
  { value: 'memo', label: 'Trabalho evitado' }
]

function ScreenCard({ row: r, onPress }: { row: RenderScreenRow; onPress: () => void }) {
  return (
    <FactCard
      title={screenName(r.screen)}
      detail={phaseName(r.phase)}
      facts={[
        { label: 'Engasgaram', value: `${formatPct(slowShare(r))} (${formatCount(r.slow_renders)} vezes)` },
        { label: 'Metade em até', value: formatDuration(r.typical_ms) },
        timeFact('95% em até', r.problem_ms, r.prev_problem_ms),
        { label: 'Desenhos', value: formatCount(r.renders) },
        { label: 'Trabalho evitado', value: formatPct(r.memo_saved_pct) }
      ]}
      onPress={onPress}
    />
  )
}

function Loaded({ data, range }: { data: RenderOverview; range: ApmViewProps['range'] }) {
  const [sort, setSort] = useState('')
  return (
    <>
      <Summary tiles={renderTiles(data.current, data.previous)} compared={data.previous !== null} terms={RENDER_TERMS} />
      <Section title="Telas do app" hint="Medido nos aparelhos das pessoas, sem dizer de quem.">
        <SortPicker columns={COLUMNS} sort={parseSort(sort, SCREEN_SORT_KEYS, DEFAULT_SCREEN_SORT)} onSort={setSort} />
        {sortedScreens(data.screens, sort).map((r) => (
          <ScreenCard key={`${r.screen}:${r.phase}`} row={r} onPress={() => router.push(apmItemRoute('telas', r.screen, range))} />
        ))}
      </Section>
      <VersionCards rows={data.versions} />
      <Section title="Ao longo do período">
        <RenderCharts timeline={data.timeline} from={data.from} to={data.to} />
      </Section>
    </>
  )
}

/** "O app está travando para quem?" */
export function ScreensView({ range, version, onRetry, top }: ApmViewProps) {
  const list = useApmData(fetchRenderOverview, windowQuery(range), version)
  return (
    <ScrollPane busy={list.busy} onReload={onRetry}>
      {top}
      <DataBlock state={list} what="as telas" onRetry={onRetry}>
        {(data) => (data.current.renders === 0 ? <EmptyPeriod view="telas" /> : <Loaded data={data} range={range} />)}
      </DataBlock>
    </ScrollPane>
  )
}
