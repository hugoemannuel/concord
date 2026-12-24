const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const pad = (n: number): string => String(n).padStart(2, '0')

export interface DayOption {
  /** AAAA-MM-DD (o formato do PublishDraft). */
  date: string
  label: string
}

/** Os 8 dias que dá para escolher (hoje + 7): Hoje, Amanhã e "Sáb 20/12". */
export function dayOptions(now: Date): DayOption[] {
  return Array.from({ length: 8 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    const label = i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : `${WEEKDAYS[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
    return { date, label }
  })
}

/** Anda o horário HH:MM em minutos, dando a volta no dia (23:45 + 15 = 00:00). */
export function shiftTime(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number)
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
}
