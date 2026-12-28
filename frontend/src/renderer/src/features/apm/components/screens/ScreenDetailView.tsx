import { useState } from 'react'
import { fetchRenderDetail, type RenderDetail, type RenderSample } from '../../api/apm'
import { useApmData } from '../../hooks/useApmData'
import { formatDuration, formatPct, formatWhen } from '../../lib/apmFormat'
import { phaseName, screenName, targetName, versionName } from '../../lib/apmNames'
import { itemQuery } from '../../lib/apmUrl'
import { selectionForPreset } from '../../lib/histogramRange'
import type { ApmViewProps } from '../../lib/viewProps'
import { ScrollTable } from '../../../../shared/ui/ScrollTable'
import { DataBlock } from '../shared/DataBlock'
import { DetailHeader } from '../shared/DetailHeader'
import { DistributionChart } from '../shared/DistributionChart'
import { EmptyPeriod } from '../shared/EmptyPeriod'
import { Section } from '../shared/Section'
import { NumberCell } from '../shared/SortableTable'
import { RenderCharts } from './RenderCharts'
import { RenderTiles } from './RenderTiles'
import { VersionsTable } from './VersionsTable'

/** Uma tela do app: quando engasga, em que versão e os piores casos. */
export function ScreenDetailView({
  url,
  version,
  onRetry,
  onOpen
}: Omit<ApmViewProps, 'onFilter'>): React.JSX.Element {
  const state = useApmData(fetchRenderDetail, itemQuery(url), version)
  return (
    <>
      <DetailHeader
        back="Todas as telas"
        title={screenName(url.item)}
        onBack={() => onOpen('telas', '')}
      />
      <DataBlock state={state} what="esta tela" onRetry={onRetry} tall>
        {(detail) =>
          detail.current.renders === 0 ? (
            <EmptyPeriod view="telas" />
          ) : (
            <ScreenBody detail={detail} />
          )
        }
      </DataBlock>
    </>
  )
}

export function ScreenBody({ detail: d }: { detail: RenderDetail }): React.JSX.Element {
  const [selection, setSelection] = useState(() => selectionForPreset(d.distribution, 'all'))
  return (
    <>
      <RenderTiles current={d.current} previous={d.previous} />
      <p className="text-ds-sm text-muted">
        O app evitou {formatPct(d.memo_saved_pct)} do trabalho desta tela reaproveitando o que não
        mudou.
      </p>
      <Section title="Ao longo do período">
        <RenderCharts timeline={d.timeline} from={d.from} to={d.to} />
      </Section>
      <Section
        title="Por aparelho e versão"
        note="Somado por hora: um trecho curto mostra a hora inteira."
      >
        <VersionsTable rows={d.versions} />
      </Section>
      <Section title="Quanto tempo os desenhos levaram">
        <DistributionChart
          bars={d.distribution}
          unit="desenhos"
          selection={selection}
          onChange={setSelection}
        />
      </Section>
      <Section title="Os desenhos mais lentos" term="desenhos">
        <Samples samples={d.samples} />
      </Section>
    </>
  )
}

function Samples({ samples }: { samples: RenderSample[] }): React.JSX.Element {
  if (samples.length === 0) {
    return (
      <p className="rounded-lg bg-surface p-3 text-ds-sm text-muted">
        Nenhum exemplo guardado neste período.
      </p>
    )
  }
  return (
    <ScrollTable
      head={['Quando', 'Levou', 'Sem reaproveitar', 'Momento', 'Página', 'Onde']}
      label="Desenhos mais lentos"
    >
      {samples.map((s) => (
        <tr key={s.id}>
          <td>{formatWhen(s.captured_at)}</td>
          <NumberCell>{formatDuration(s.actual_ms)}</NumberCell>
          <NumberCell>{formatDuration(s.base_ms)}</NumberCell>
          <td>{phaseName(s.phase)}</td>
          <td className="font-mono text-ds-xs">{s.route_pattern || '/'}</td>
          <td>
            {targetName(s.target)}, {versionName(s.app_version)}
          </td>
        </tr>
      ))}
    </ScrollTable>
  )
}
