// Cópia do desktop (frontend/src/renderer/src/features/serverstats/lib/statsFormat.ts): mantenha os dois iguais.
import type { ServerStats, StatNewcomers, StatTotal } from '../api/serverStats'
import { numberLabel } from '../../../shared/lib/numberLabel'
import type { Bar } from '../../../shared/ui/chart/BarChart'

// Estatísticas do servidor em texto. Puro.

/** Os períodos da tela, em dias (os mesmos que o servidor aceita). */
export const STATS_PERIODS = [7, 30, 90] as const
export const DEFAULT_PERIOD = 30

/** "2026-12-21" → "21/12" (sem passar por Date: o dia já é o de Brasília). */
export function dayLabel(day: string): string {
  const [, month, date] = day.split('-')
  return `${date}/${month}`
}

export const hoursOf = (seconds: number): number => seconds / 3600

/** "45 min", "1,5 h", "128 h". */
export function voiceLabel(seconds: number): string {
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`
  return `${numberLabel(hoursOf(seconds), seconds < 36_000 ? 1 : 0)} h`
}

/** " (+12%)", " (−5%)", " (igual)"; vazio quando antes era zero. */
export function changeLabel({ value, previous }: StatTotal): string {
  if (!previous) return ''
  const pct = Math.round(((value - previous) / previous) * 100)
  if (pct === 0) return ' (igual)'
  return ` (${pct > 0 ? '+' : '−'}${numberLabel(Math.abs(pct), 0)}%)`
}

/** O período pega dias em que voz e saídas ainda não eram contadas. */
const startsUncounted = (stats: ServerStats): boolean => stats.series.some((d) => d.voice_seconds === null)

export interface StatTileData {
  label: string
  value: string
  hint: string
}

/** Os números do topo, com o período anterior ou desde quando contam. */
export function statTiles(stats: ServerStats): StatTileData[] {
  const partial = startsUncounted(stats) ? `Conta desde ${dayLabel(stats.since)}` : ''
  const tile = (
    label: string,
    total: StatTotal,
    missing: string,
    format: (v: number) => string = numberLabel
  ): StatTileData => ({
    label,
    value: format(total.value),
    hint:
      total.previous === null
        ? missing
        : `${format(total.previous)} nos ${stats.days} dias anteriores${changeLabel(total)}`
  })
  const members = tile('Membros', stats.members, '')
  if (stats.members.previous !== null) {
    members.hint = `${numberLabel(stats.members.previous)} há ${stats.days} dias${changeLabel(stats.members)}`
  }
  return [
    members,
    tile('Entradas', stats.joins, ''),
    tile('Saídas', stats.leaves, partial),
    tile('Mensagens', stats.messages, ''),
    tile('Pessoas ativas por dia', stats.active, 'Em média'),
    tile('Tempo em voz', stats.voice_seconds, partial, voiceLabel)
  ]
}

/** Nada aconteceu ainda (servidor novo ou parado). */
export function isEmptyStats(stats: ServerStats): boolean {
  return stats.series.every((d) => !d.messages && !d.active && !d.joins && !d.leaves && !d.voice_seconds)
}

export const hourBars = (hours: (number | null)[]): Bar[] =>
  hours.map((value, hour) => ({ label: `${hour}h`, value }))

/** "Mais movimento às 21h: 6 pessoas ativas, em média." null sem horário para mostrar. */
export function peakLine(hours: (number | null)[]): string | null {
  const top = Math.max(...hours.map((h) => h ?? 0))
  if (top <= 0) return null
  const when = `Mais movimento às ${hours.indexOf(top)}h`
  // "0,1 pessoa em média" não diz nada a ninguém.
  if (top < 1) return `${when}.`
  const people = `${numberLabel(top)} ${numberLabel(top) === '1' ? 'pessoa ativa' : 'pessoas ativas'}`
  return `${when}: ${people}, em média.`
}

/** De quem entrou, quantos ainda participavam uma semana depois. */
export function newcomersLine({ from, to, joined, returned_pct }: StatNewcomers): string {
  const when = from === to ? `em ${dayLabel(from)}` : `entre ${dayLabel(from)} e ${dayLabel(to)}`
  return `Das ${joined} entradas ${when}, cerca de ${returned_pct}% escreveram ou entraram em voz entre o 7º e o 13º dia no servidor.`
}

/** Por que ainda não dá para dizer quem ficou. */
export const newcomersMissing = (stats: ServerStats): string =>
  `Ainda não dá para dizer neste período. São pelo menos ${stats.min_people} pessoas, duas semanas depois de entrarem, e só conta quem entrou depois de ${dayLabel(stats.since)}.`

/** Até quando vão os números e desde quando cada um conta. */
export function countingNotes(stats: ServerStats): string[] {
  const notes = [
    `Membros é o total de agora. Os outros números vão até ${dayLabel(stats.to)}: cada dia entra depois da meia-noite, no horário de Brasília. Bots não contam, e o tempo em voz não inclui quem ficou 10 minutos sem falar.`,
    'Os totais somam todos os canais do servidor, inclusive os que você não vê.'
  ]
  if (startsUncounted(stats)) {
    notes.push(
      `Voz e saídas contam desde ${dayLabel(stats.since)}. Antes disso, as entradas são só de quem ainda está no servidor, e as pessoas ativas são só as que escreveram.`
    )
  }
  // O passado foi montado com as mensagens que ainda existiam.
  if (stats.messages.previous !== null && stats.joins.previous === null) {
    notes.push(`Mensagens apagadas antes de ${dayLabel(stats.since)} não entram na conta nem na comparação.`)
  }
  return notes
}
