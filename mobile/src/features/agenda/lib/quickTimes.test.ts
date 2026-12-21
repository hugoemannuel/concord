import { dateField, maskDate, maskTime, MAX_REMIND_DAYS, MAX_SCHEDULE_DAYS, parseFields, remindTimes, scheduleTimes, timeField, whenError, whenLabel } from './quickTimes'

// Datas locais: o teste vale em qualquer fuso. 21/12/2026 é uma segunda.
const monday = new Date(2026, 11, 21, 15, 0)
const sunday = new Date(2026, 11, 27, 15, 0)

const ids = (list: { id: string }[]): string[] => list.map((o) => o.id)
const at = (list: { id: string; at: Date }[], id: string): Date | undefined =>
  list.find((o) => o.id === id)?.at

describe('scheduleTimes', () => {
  it('segunda à tarde: 1 hora, hoje às 20 h, amanhã e a segunda que vem às 9 h', () => {
    const list = scheduleTimes(monday)
    expect(ids(list)).toEqual(['hour', 'evening', 'tomorrow', 'monday'])
    expect(at(list, 'hour')).toEqual(new Date(2026, 11, 21, 16, 0))
    expect(at(list, 'evening')).toEqual(new Date(2026, 11, 21, 20, 0))
    expect(at(list, 'tomorrow')).toEqual(new Date(2026, 11, 22, 9, 0))
    expect(at(list, 'monday')).toEqual(new Date(2026, 11, 28, 9, 0))
  })

  it('perto das 20 h não oferece "hoje à noite"', () => {
    expect(ids(scheduleTimes(new Date(2026, 11, 21, 19, 30)))).not.toContain('evening')
  })

  it('no domingo não repete amanhã como segunda', () => {
    expect(ids(scheduleTimes(sunday))).toEqual(['hour', 'evening', 'tomorrow'])
  })
})

describe('remindTimes', () => {
  it('20 minutos, 1 e 3 horas, amanhã e próxima semana', () => {
    const list = remindTimes(monday)
    expect(ids(list)).toEqual(['20min', 'hour', '3hours', 'tomorrow', 'week'])
    expect(at(list, '20min')).toEqual(new Date(2026, 11, 21, 15, 20))
    expect(at(list, 'week')).toEqual(new Date(2026, 11, 28, 9, 0))
  })

  it('no domingo, a próxima semana não é amanhã', () => {
    expect(at(remindTimes(sunday), 'week')).toEqual(new Date(2027, 0, 4, 9, 0))
  })
})

describe('whenError', () => {
  const inDays = (days: number): string => new Date(monday.getTime() + days * 86_400_000).toISOString()

  it('vazio, no passado e além do limite', () => {
    expect(whenError(null, monday, MAX_SCHEDULE_DAYS)).toBe('Escolha a data e a hora.')
    expect(whenError(inDays(0), monday, MAX_SCHEDULE_DAYS)).toBe('Escolha um horário que ainda não passou.')
    expect(whenError(inDays(31), monday, MAX_SCHEDULE_DAYS)).toBe('O limite é de 30 dias.')
    expect(whenError(inDays(366), monday, MAX_REMIND_DAYS)).toBe('O limite é de 1 ano.')
  })

  it('dentro do limite vale', () => {
    expect(whenError(inDays(29), monday, MAX_SCHEDULE_DAYS)).toBeNull()
    expect(whenError(inDays(364), monday, MAX_REMIND_DAYS)).toBeNull()
  })
})

describe('whenLabel', () => {
  it('hoje, amanhã, ontem e a data', () => {
    expect(whenLabel(new Date(2026, 11, 21, 20, 0), monday)).toBe('hoje às 20:00')
    expect(whenLabel(new Date(2026, 11, 22, 9, 5), monday)).toBe('amanhã às 09:05')
    expect(whenLabel(new Date(2026, 11, 20, 9, 0), monday)).toBe('ontem às 09:00')
    expect(whenLabel(new Date(2026, 11, 28, 9, 0), monday)).toMatch(/28 de dez.* às 09:00/)
    expect(whenLabel(new Date(2027, 5, 1, 9, 0), monday)).toContain('2027')
  })
})

describe('data e hora digitadas', () => {
  it('a máscara põe as barras e os dois-pontos', () => {
    expect(maskDate('21')).toBe('21')
    expect(maskDate('2112')).toBe('21/12')
    expect(maskDate('21122026999')).toBe('21/12/2026')
    expect(maskTime('0905')).toBe('09:05')
    expect(maskTime('9h')).toBe('9')
  })

  it('volta para o mesmo instante e recusa o que não existe', () => {
    expect(parseFields(dateField(monday), timeField(monday))).toBe(monday.toISOString())
    for (const [date, time] of [
      ['31/02/2027', '10:00'],
      ['21/12/2026', '25:00'],
      ['21/12', '10:00'],
      ['21/12/2026', '']
    ]) {
      expect(parseFields(date, time)).toBeNull()
    }
  })
})
