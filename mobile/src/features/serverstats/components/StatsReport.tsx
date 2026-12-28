import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { numberLabel } from '../../../shared/lib/numberLabel'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { BarChart } from '../../../shared/ui/chart/BarChart'
import { LineChart, type ChartSeries } from '../../../shared/ui/chart/LineChart'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import type { ServerStats, StatChannel, StatDay } from '../api/serverStats'
import { countingNotes, dayLabel, hourBars, hoursOf, isEmptyStats, newcomersLine, newcomersMissing, peakLine, statTiles, voiceLabel, type StatTileData } from '../lib/statsFormat'
import { StatsTable } from './StatsTable'

function Tile({ label, value, hint }: StatTileData) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileValue}>{value}</Text>
      {hint ? <Text style={styles.small}>{hint}</Text> : null}
    </View>
  )
}

const voiceHours = (day: StatDay): number | null => (day.voice_seconds === null ? null : hoursOf(day.voice_seconds))

const dayRow = (d: StatDay): string[] => [dayLabel(d.day), numberLabel(d.messages), numberLabel(d.active), d.voice_seconds === null ? '—' : voiceLabel(d.voice_seconds), numberLabel(d.joins), numberLabel(d.leaves)]

/** Os números de cada dia, do mais novo para o mais antigo. */
function DaysTable({ series }: { series: StatDay[] }) {
  return <StatsTable summary="Ver os dias em tabela" label="Números de cada dia" head={['Dia', 'Mensagens', 'Pessoas ativas', 'Voz', 'Entradas', 'Saídas']} rows={[...series].reverse().map(dayRow)} />
}

/** Mensagens, pessoas, voz e entradas dia a dia, em gráficos e em tabela. */
function DailyCharts({ series }: { series: StatDay[] }) {
  if (series.length < 2) {
    return (
      <SettingsBlock title="Dia a dia">
        <Text style={styles.muted}>Os gráficos aparecem a partir do segundo dia.</Text>
        <DaysTable series={series} />
      </SettingsBlock>
    )
  }
  const chart = (title: string, unit: string, lines: ChartSeries[]) => <LineChart title={title} unit={unit} times={series.map((d) => d.day)} pointLabel={dayLabel} series={lines} />
  return (
    <SettingsBlock title="Dia a dia">
      {chart('Mensagens por dia', '', [{ label: 'Mensagens', values: series.map((d) => d.messages), slot: 1 }])}
      {chart('Pessoas ativas por dia', '', [{ label: 'Escreveram ou entraram em voz', values: series.map((d) => d.active), slot: 1 }])}
      {chart('Horas em voz por dia', 'h', [{ label: 'Voz', values: series.map(voiceHours), slot: 1 }])}
      {chart('Entradas e saídas por dia', '', [
        { label: 'Entradas', values: series.map((d) => d.joins), slot: 1 },
        { label: 'Saídas', values: series.map((d) => d.leaves), slot: 2, dashed: true }
      ])}
      <DaysTable series={series} />
    </SettingsBlock>
  )
}

/** Em que horas do dia há mais gente (só horas com gente suficiente). */
function BusyHours({ hours, minPeople }: { hours: (number | null)[]; minPeople: number }) {
  const peak = peakLine(hours)
  const bars = hourBars(hours)
  const few = `menos de ${minPeople} pessoas`
  return (
    <SettingsBlock title="Horários de maior movimento">
      {peak ? (
        <>
          <Text style={styles.muted}>{peak}</Text>
          <BarChart title="Pessoas ativas por horário" unit="em média" bars={bars} emptyLabel={few} labelEvery={6} />
          <Text style={styles.muted}>Horário de Brasília. Horários com {few} no período ficam vazios.</Text>
          <StatsTable summary="Ver os horários em tabela" label="Pessoas ativas por horário" head={['Horário', 'Pessoas ativas, em média']} rows={bars.map((bar) => [bar.label, bar.value === null ? few : numberLabel(bar.value)])} />
        </>
      ) : (
        <Text style={styles.muted}>Um horário aparece quando pelo menos {minPeople} pessoas participam nele durante o período.</Text>
      )}
    </SettingsBlock>
  )
}

/** O que não está aqui é canal de texto. */
const TYPE_ICONS: Record<string, 'volume-high' | 'chatbubbles'> = { voice: 'volume-high', forum: 'chatbubbles' }

function channelLine(c: StatChannel): string {
  const parts = [`${numberLabel(c.people)} ${c.people === 1 ? 'pessoa' : 'pessoas'}`, `${numberLabel(c.messages)} ${c.messages === 1 ? 'mensagem' : 'mensagens'}`]
  if (c.type === 'voice') parts.push(`${voiceLabel(c.voice_seconds)} em voz`)
  return parts.join(' · ')
}

/** Os canais com mais gente, entre os que quem olha pode ver. */
function TopChannels({ channels, minPeople }: { channels: StatChannel[]; minPeople: number }) {
  return (
    <SettingsBlock title="Canais mais usados">
      {channels.map((c) => (
        <View key={c.id} style={styles.channel}>
          {TYPE_ICONS[c.type] ? <Ionicons name={TYPE_ICONS[c.type]} size={18} color={colors.textMuted} /> : <Text style={styles.hash}>#</Text>}
          <View style={styles.channelTexts}>
            <Text numberOfLines={1} style={styles.name}>
              {c.name}
            </Text>
            <Text style={styles.small}>{channelLine(c)}</Text>
          </View>
        </View>
      ))}
      <Text style={styles.muted}>Só aparecem canais que você vê e em que pelo menos {minPeople} pessoas participaram no período.</Text>
    </SettingsBlock>
  )
}

function EmptyStats() {
  return (
    <View style={styles.empty}>
      <Ionicons name="stats-chart" size={24} color={colors.textMuted} />
      <Text style={styles.name}>Ainda não há o que mostrar</Text>
      <Text style={[styles.muted, styles.center]}>Quando as pessoas conversarem ou entrarem em voz, os números aparecem aqui no dia seguinte.</Text>
    </View>
  )
}

/** A tela com os dados na mão (sem buscar nada). */
export function StatsReport({ stats }: { stats: ServerStats }) {
  return (
    <View style={styles.report}>
      <View style={styles.tiles}>
        {statTiles(stats).map((t) => (
          <Tile key={t.label} {...t} />
        ))}
      </View>
      {isEmptyStats(stats) ? (
        <EmptyStats />
      ) : (
        <>
          <DailyCharts series={stats.series} />
          <BusyHours hours={stats.hours} minPeople={stats.min_people} />
          <TopChannels channels={stats.channels} minPeople={stats.min_people} />
          <SettingsBlock title="Quem entrou continua por aqui?">
            <Text style={styles.text}>{stats.newcomers ? newcomersLine(stats.newcomers) : newcomersMissing(stats)}</Text>
          </SettingsBlock>
        </>
      )}
      {countingNotes(stats).map((note) => (
        <Text key={note} style={styles.muted}>
          {note}
        </Text>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  report: { gap: spacing.xl },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { flexGrow: 1, flexBasis: '45%', gap: 2, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  tileLabel: { color: colors.textSecondary, fontSize: fontSize.sm },
  tileValue: { color: colors.textStrong, fontSize: fontSize.xl, fontWeight: '700' },
  small: { color: colors.textMuted, fontSize: fontSize.xs },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  center: { textAlign: 'center' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  channel: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  channelTexts: { flex: 1, minWidth: 0 },
  hash: { width: 18, color: colors.textMuted, fontSize: fontSize.md, textAlign: 'center' },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  empty: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle }
})
