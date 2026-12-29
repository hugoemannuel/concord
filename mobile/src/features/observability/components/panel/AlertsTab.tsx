import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Section, Tag } from '../../../team/components/kit/Blocks'
import { FactCard, ValueList } from '../../../team/components/kit/FactCard'
import { ListPane } from '../../../team/components/kit/ListPane'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { useLoad } from '../../../team/hooks/useLoad'
import { fetchAlertReport, type AlertReport, type AlertRow, type AlertSeverity } from '../../api/alerts'
import { alertDuration, channelLabel, recurrence, severityLabel } from '../../lib/panel/alertFormat'
import { timeLabel } from '../../lib/panel/timeLabel'
import { ONLY_DEVS } from './texts'

const load = (days: string): Promise<AlertReport> => fetchAlertReport(Number(days))

function Severity({ severity }: { severity: AlertSeverity }) {
  return <Tag label={severityLabel(severity)} tone={severity === 'critico' ? 'danger' : 'warning'} />
}

/** O que está disparado agora, com o último número visto. */
function ActiveAlert({ row }: { row: AlertRow }) {
  return (
    <FactCard
      title={row.title || row.rule_id}
      detail={row.text}
      tags={<Severity severity={row.severity} />}
      facts={[
        { label: 'Canal', value: channelLabel(row.channel) },
        { label: 'Início', value: `desde ${timeLabel(row.started_at)} (${alertDuration(row)})` }
      ]}
    />
  )
}

function PastAlert({ row }: { row: AlertRow }) {
  return (
    <FactCard
      title={row.title || row.rule_id}
      detail={row.text}
      tags={<Severity severity={row.severity} />}
      facts={[
        { label: 'Início', value: timeLabel(row.started_at) },
        { label: 'Duração', value: alertDuration(row) },
        { label: 'Canal', value: channelLabel(row.channel) }
      ]}
    />
  )
}

const lastSummary = (at: string | null | undefined): string =>
  at ? `Último resumo diário: ${timeLabel(at)}.` : 'Nenhum resumo diário enviado ainda (sai às 8h, horário de Brasília).'

/** Tudo o que vem antes do histórico. */
function Summary({ report }: { report: AlertReport }) {
  const repeated = recurrence(report.history).map((c) => ({ label: c.title, value: String(c.count) }))
  return (
    <>
      {report.enabled ? (
        <Notice>{lastSummary(report.last_summary_at)}</Notice>
      ) : (
        <Text style={styles.off}>Os alertas estão desligados neste servidor (ALERTS_SERVER_ID vazio). Veja docs/HOSPEDAGEM.md.</Text>
      )}
      <Section title="Disparados agora">
        {report.active.length === 0 ? <Notice>Nada disparado agora.</Notice> : null}
        {report.active.map((r) => (
          <ActiveAlert key={r.id} row={r} />
        ))}
      </Section>
      {repeated.length > 0 ? (
        <Section title="Recorrência">
          <ValueList rows={repeated} />
        </Section>
      ) : null}
      <Section title="Histórico" />
    </>
  )
}

/** Aba Alertas: o que está disparado agora, o que se repete e o histórico do período. */
export function AlertsTab({ days }: { days: number }) {
  const { state, busy, reload } = useLoad(load, String(days))
  const report = state.status === 'ready' ? state.data : null
  return (
    <ListPane
      items={report?.history ?? []}
      keyOf={(r) => String(r.id)}
      renderItem={(r) => <PastAlert row={r} />}
      header={report ? <Summary report={report} /> : null}
      empty={
        <LoadPane state={state} onRetry={reload} failedText="Não foi possível carregar os alertas." forbidden={ONLY_DEVS}>
          {() => <Notice>Nenhum alerta no período.</Notice>}
        </LoadPane>
      }
      busy={busy}
      onReload={reload}
    />
  )
}

const styles = StyleSheet.create({ off: { color: colors.textWarning, fontSize: fontSize.sm } })
