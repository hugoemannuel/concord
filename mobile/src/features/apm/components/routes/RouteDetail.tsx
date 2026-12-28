import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Section } from '../../../team/components/kit/Blocks'
import { ValueList } from '../../../team/components/kit/FactCard'
import { Notice } from '../../../team/components/kit/LoadPane'
import { fetchEndpointDetail, type EndpointDetail } from '../../api/apm'
import { formatCount, formatPct } from '../../lib/apmFormat'
import { statusName } from '../../lib/apmNames'
import { errorsWithoutStatus, mostRepeated, repeatedText } from '../../lib/routeDetail'
import { totalsTiles } from '../../lib/tiles'
import type { ApmDetailProps } from '../../lib/viewProps'
import { RouteQueries } from '../queries/QueryCards'
import { EmptyPeriod } from '../shared/DataBlock'
import { DetailPane } from '../shared/DetailPane'
import { TrafficCharts } from '../shared/PeriodCharts'
import { Summary, TOTALS_TERMS } from '../shared/Summary'
import { TermsHelp } from '../shared/TermsHelp'
import { LayerBar } from './LayerBar'
import { RouteExamples } from './RouteExamples'

/** Os erros da rota, um tipo de resposta por linha. */
function Statuses({ detail }: { detail: EndpointDetail }) {
  if (detail.errors === 0) return <Notice>Nenhum erro neste período.</Notice>
  const amount = (count: number): string => `${formatCount(count)} (${formatPct((count / Math.max(1, detail.requests)) * 100)})`
  const unknown = errorsWithoutStatus(detail)
  return (
    <ValueList
      rows={[
        ...detail.statuses.map((s) => ({ label: `${s.status}: ${statusName(s.status)}`, value: amount(s.count), tone: s.status >= 500 ? ('danger' as const) : undefined })),
        ...(unknown > 0 ? [{ label: 'Sem detalhe (medição antiga)', value: amount(unknown) }] : [])
      ]}
    />
  )
}

function Loaded({ detail, range }: { detail: EndpointDetail; range: ApmDetailProps['range'] }) {
  const { current, previous } = detail
  return (
    <>
      <Summary tiles={totalsTiles(current, previous)} compared={previous !== null} terms={TOTALS_TERMS} />
      {current.n_plus_one_pct > 0 ? <Text style={styles.repeated}>{repeatedText(current.n_plus_one_pct, mostRepeated(detail.queries))}</Text> : null}
      <Section title="Ao longo do período">
        <TrafficCharts timeline={detail.timeline} from={detail.from} to={detail.to} totals={current} />
      </Section>
      <Section title="Para onde vai o tempo">
        <LayerBar breakdown={detail.breakdown} />
        <TermsHelp terms={[{ label: 'Para onde vai o tempo', term: 'camadas' }]} />
      </Section>
      <Section title="Erros">
        <Statuses detail={detail} />
      </Section>
      <Section title="Consultas desta rota" hint="Só as que mais gastaram tempo do servidor são guardadas.">
        {detail.queries.length === 0 ? <Notice>Nenhuma consulta guardada neste período.</Notice> : <RouteQueries rows={detail.queries} range={range} />}
      </Section>
      <RouteExamples detail={detail} />
    </>
  )
}

/** "O que aconteceu nesta rota?" */
export function RouteDetail(props: ApmDetailProps) {
  return (
    <DetailPane {...props} view="rotas" load={fetchEndpointDetail} what="esta rota" mono titleOf={() => props.item}>
      {(detail) => (detail.requests === 0 ? <EmptyPeriod view="rotas" /> : <Loaded detail={detail} range={props.range} />)}
    </DetailPane>
  )
}

const styles = StyleSheet.create({ repeated: { color: colors.textWarning, fontSize: fontSize.sm, lineHeight: 20 } })
