import type { RankMetric, RetroStory } from '../api/retrospectiva'
import { bigTime, count } from './format'

export interface ShareStat {
  value: string
  label: string
}

const MAX_STATS = 6

const time = (seconds: number): string => {
  const { value, unit } = bigTime(seconds)
  return `${count(value)}${unit.startsWith('hora') ? 'h' : 'min'}`
}

const amount = (n: number | undefined, one: string, many: string): ShareStat | null =>
  n ? { value: count(n), label: n === 1 ? one : many } : null

/**
 * Os números do cartão, do mais forte para o mais fraco. O cartão sai da
 * Salinha: aqui não entra nome de outra pessoa, de canal nem de servidor.
 */
export function shareStats(s: RetroStory): ShareStat[] {
  const all = [
    amount(s.messages?.total, 'mensagem', 'mensagens'),
    s.voice && { value: time(s.voice.seconds), label: 'em call' },
    amount(s.voice?.people, 'pessoa na call', 'pessoas na call'),
    s.lives && { value: time(s.lives.seconds), label: 'ao vivo' },
    amount(s.reactions?.given, 'reação', 'reações'),
    amount(s.days.total, 'dia de casa', 'dias de casa'),
    amount(s.friends, 'amizade nova', 'amizades novas'),
    amount(s.badges?.count, 'badge novo', 'badges novos'),
    { value: String(s.level), label: 'nível' }
  ]
  return all.filter((x): x is ShareStat => x !== null).slice(0, MAX_STATS)
}

const RANK_LABEL: Record<RankMetric, string> = { messages: 'no chat', voice: 'em call', reactions: 'em reações' }

/** A etiqueta colada no cartão: a melhor posição da pessoa. */
export function shareRank(s: RetroStory): string | null {
  const best = s.ranks[0]
  return best ? `Top ${best.percent}% ${RANK_LABEL[best.metric]}` : null
}
