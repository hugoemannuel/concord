import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Section } from '../../../team/components/kit/Blocks'
import { FactCard } from '../../../team/components/kit/FactCard'
import { Notice } from '../../../team/components/kit/LoadPane'
import { fetchRenderDetail, type RenderDetail, type RenderSample } from '../../api/apm'
import { formatDuration, formatPct, formatWhen } from '../../lib/apmFormat'
import { phaseName, screenName, targetName, versionName } from '../../lib/apmNames'
import { selectionForPreset } from '../../lib/histogramRange'
import { renderTiles } from '../../lib/tiles'
import type { ApmDetailProps } from '../../lib/viewProps'
import { EmptyPeriod } from '../shared/DataBlock'
import { DetailPane } from '../shared/DetailPane'
import { DistributionChart } from '../shared/DistributionChart'
import { RenderCharts } from '../shared/PeriodCharts'
import { RENDER_TERMS, Summary } from '../shared/Summary'
import { VersionCards } from './VersionCards'

function SampleCard({ sample: s }: { sample: RenderSample }) {
  return (
    <FactCard
      title={formatDuration(s.actual_ms)}
      detail={formatWhen(s.captured_at)}
      facts={[
        { label: 'Sem reaproveitar', value: formatDuration(s.base_ms) },
        { label: 'Momento', value: phaseName(s.phase) },
        { label: 'Página', value: s.route_pattern || '/' },
        { label: 'Onde', value: `${targetName(s.target)}, ${versionName(s.app_version)}` }
      ]}
    />
  )
}

function Loaded({ detail: d }: { detail: RenderDetail }) {
  const [selection, setSelection] = useState(() => selectionForPreset(d.distribution, 'all'))
  return (
    <>
      <Summary tiles={renderTiles(d.current, d.previous)} compared={d.previous !== null} terms={RENDER_TERMS} />
      <Text style={styles.memo}>O app evitou {formatPct(d.memo_saved_pct)} do trabalho desta tela reaproveitando o que não mudou.</Text>
      <Section title="Ao longo do período">
        <RenderCharts timeline={d.timeline} from={d.from} to={d.to} />
      </Section>
      <VersionCards rows={d.versions} />
      <Section title="Quanto tempo os desenhos levaram">
        <DistributionChart bars={d.distribution} unit="desenhos" selection={selection} onChange={setSelection} />
      </Section>
      <Section title="Os desenhos mais lentos">
        {d.samples.length === 0 ? <Notice>Nenhum exemplo guardado neste período.</Notice> : null}
        {d.samples.map((s) => (
          <SampleCard key={s.id} sample={s} />
        ))}
      </Section>
    </>
  )
}

/** Uma tela do app: quando engasga, em que versão e os piores casos. */
export function ScreenDetail(props: ApmDetailProps) {
  return (
    <DetailPane {...props} view="telas" load={fetchRenderDetail} what="esta tela" titleOf={() => screenName(props.item)}>
      {(d) => (d.current.renders === 0 ? <EmptyPeriod view="telas" /> : <Loaded detail={d} />)}
    </DetailPane>
  )
}

const styles = StyleSheet.create({ memo: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 } })
