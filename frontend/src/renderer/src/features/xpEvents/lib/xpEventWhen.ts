// Quando um evento de XP acontece, em texto curto no fuso do aparelho:
// "sáb 12/12, 19h–22h", "sex 25/12, o dia todo", "sáb 12/12 a dom 13/12". Puro.

import type { XpEvent } from './xpEvents'

const DAY_MS = 86_400_000

interface Moment {
  day: string
  hour: string
}

function moment(ms: number, timeZone?: string): Moment {
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date(ms))
  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? ''
  const minute = get('minute')
  return {
    day: `${get('weekday').replace('.', '')} ${get('day')}/${get('month')}`,
    hour: `${get('hour')}h${minute === '00' ? '' : minute}`
  }
}

export function formatXpEventWhen(
  event: Pick<XpEvent, 'starts_at' | 'ends_at'>,
  timeZone?: string
): string {
  const start = Date.parse(event.starts_at)
  const end = Date.parse(event.ends_at)
  const first = moment(start, timeZone)
  if (end - start > DAY_MS) return `${first.day} a ${moment(end - 1, timeZone).day}`
  if (end - start === DAY_MS && first.hour === '0h') return `${first.day}, o dia todo`
  return `${first.day}, ${first.hour}–${moment(end, timeZone).hour}`
}
