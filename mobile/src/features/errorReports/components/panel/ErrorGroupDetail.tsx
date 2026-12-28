import { StyleSheet, Text } from 'react-native'
import { useNow } from '../../../../shared/hooks/useNow'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { timeLabel } from '../../../observability/lib/panel/timeLabel'
import { DetailRow, Section, Tag } from '../../../team/components/kit/Blocks'
import { FactCard, ValueList } from '../../../team/components/kit/FactCard'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { ScrollPane } from '../../../team/components/kit/ScrollPane'
import { useLoad } from '../../../team/hooks/useLoad'
import { getErrorGroup, type ErrorGroup, type ErrorGroupDetail as Detail, type ErrorOccurrence } from '../../api/errorPanel'
import { agoLabel, errorTitle, peopleLabel, sourceLabel, targetLabel, timesLabel, whereLabel } from '../../lib/errorPanelFormat'
import { ErrorStack } from './ErrorStack'

const load = (key: string): Promise<Detail> => getErrorGroup(...(JSON.parse(key) as [string, number]))

const list = (items: string[]): string => (items.length === 0 ? '—' : items.join(', '))
const when = (iso: string, now: number): string => `${agoLabel(iso, now)} (${timeLabel(iso)})`

function summary(g: ErrorGroup, now: number): [string, string][] {
  return [
    ['Origem', sourceLabel(g.source)],
    ['Vezes', timesLabel(g.count)],
    ['Pessoas', peopleLabel(g.users)],
    ['Alvos', list(g.targets.map(targetLabel))],
    ['Primeira vez', when(g.first_seen, now)],
    ['Última vez', when(g.last_seen, now)],
    ['Versões', list(g.versions)],
    ['Sistemas', list(g.systems)]
  ]
}

function OccurrenceCard({ row: o }: { row: ErrorOccurrence }) {
  return (
    <FactCard
      title={o.username || '—'}
      detail={timeLabel(o.at)}
      facts={[
        { label: 'Versão', value: o.app_version || '—' },
        { label: 'Sistema', value: o.os || '—' },
        { label: 'Alvo', value: targetLabel(o.target) },
        { label: 'Tela', value: o.screen || '—' },
        { label: 'Call/live', value: whereLabel(o) },
        { label: 'Vezes', value: timesLabel(o.count) }
      ]}
    />
  )
}

function Loaded({ detail, now }: { detail: Detail; now: number }) {
  const g = detail.group
  return (
    <>
      <Text accessibilityRole="header" selectable style={styles.title}>
        {errorTitle(g.kind, g.message)}
      </Text>
      {g.new_in_version ? <Tag label="Novo nesta versão" tone="warning" /> : null}
      {summary(g, now).map(([label, value]) => (
        <DetailRow key={label} label={label}>
          {value}
        </DetailRow>
      ))}
      <ErrorStack stack={detail.stack} translated={detail.translated} />
      <Section title="Telas">
        {detail.screens.length === 0 ? <Notice>Nenhuma tela registrada.</Notice> : <ValueList rows={detail.screens.map((s) => ({ label: s.screen || '—', value: timesLabel(s.count) }))} />}
      </Section>
      <Section title="Últimas ocorrências">
        {detail.recent.length === 0 ? <Notice>Nenhuma ocorrência no período.</Notice> : null}
        {detail.recent.map((o, i) => (
          <OccurrenceCard key={`${o.at}-${i}`} row={o} />
        ))}
      </Section>
    </>
  )
}

/** Um grupo de erro: resumo, pilha, telas e últimas ocorrências (até 30). */
export function ErrorGroupDetail({ fingerprint, days }: { fingerprint: string; days: number }) {
  const now = useNow(60_000)
  const { state, busy, reload } = useLoad(load, JSON.stringify([fingerprint, days]))
  return (
    <ScrollPane busy={busy} onReload={reload}>
      <LoadPane
        state={state}
        onRetry={reload}
        failedText="Não foi possível carregar os erros."
        notFound="Esse erro não aparece no período escolhido."
        forbidden="Só os devs do Salinha veem esta página."
      >
        {(detail) => <Loaded detail={detail} now={now} />}
      </LoadPane>
    </ScrollPane>
  )
}

const styles = StyleSheet.create({ title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' } })
